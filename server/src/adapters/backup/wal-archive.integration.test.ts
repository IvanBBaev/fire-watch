/**
 * Point-in-time recovery against a real Postgres (TASKS R5-SRE-11; OPERATIONS §5, §6.3 rule
 * 6): base backup, WAL archived by the `archive_command` production runs (read out of
 * `infra/compose.yaml`), shipped, restored to an instant between two writes, and opened by a
 * second server. The first write is there, the second is not.
 *
 * `age` is a pass-through, as in `backup-restore.integration.test.ts`. `archive_timeout` is
 * five seconds instead of five minutes; nothing forces a segment switch, so the test also
 * shows that the timeout alone gets a write into the archive.
 */

import { execFile, execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Pool } from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { parse } from 'yaml';

import { isWalSegmentName, WAL_LAG_WARN_SECONDS } from '../../core/backup/wal-archive.js';
import { runBaseBackup, runWalRestore, runWalShip } from '../../core/backup/wal-run.js';
import { systemClock } from '../clock/system-clock.js';
import { createLocalFsBackupStore } from './local-fs-backup-store.js';
import type { PgConnection } from './pg-backup-tools.js';
import { createProcessRunner } from './process-runner.js';
import {
  createFsWalLedger,
  createFsWalSpool,
  createPgBaseBackupProducer,
  createPsqlWalDatabase,
  createWalRestoreWorkspace,
} from './wal-tools.js';

const execFileAsync = promisify(execFile);
const POSTGIS_IMAGE = process.env['FIRE_WATCH_PG_IMAGE'] ?? 'postgis/postgis:16-3.4';
const serverDir = fileURLToPath(new URL('../../../', import.meta.url));
const dbmateBin = fileURLToPath(new URL('../../../node_modules/.bin/dbmate', import.meta.url));
const composeFile = new URL('../../../../infra/compose.yaml', import.meta.url);

function dockerAvailable(): boolean {
  try {
    execFileSync('docker', ['info'], { stdio: 'ignore', timeout: 15_000 });
    return true;
  } catch {
    return false;
  }
}

const hasDocker = dockerAvailable();
if (!hasDocker && process.env['FIRE_WATCH_REQUIRE_DOCKER'] === '1') {
  throw new Error('FIRE_WATCH_REQUIRE_DOCKER=1 but no Docker daemon is reachable');
}

function productionArchiveCommand(): string {
  const compose = parse(readFileSync(composeFile, 'utf8'), { merge: true }) as {
    services: { postgres: { command: string[] } };
  };
  const setting = compose.services.postgres.command.find((c) => c.startsWith('archive_command='));
  if (setting === undefined) throw new Error('compose sets no archive_command');
  return setting;
}

describe.skipIf(!hasDocker)('WAL archive and point-in-time recovery', () => {
  let container: StartedPostgreSqlContainer;
  let pool: Pool;
  let work: string;
  let connection: PgConnection;
  let ageCommand: string;
  const runner = createProcessRunner();

  const docker = async (...args: string[]): Promise<string> =>
    (await execFileAsync('docker', args)).stdout.trim();
  const store = () => createLocalFsBackupStore({ root: join(work, 'bucket'), clock: systemClock });

  beforeAll(async () => {
    work = mkdtempSync(join(tmpdir(), 'fw-wal-it-'));
    const spoolDir = join(work, 'spool');
    mkdirSync(spoolDir);
    // Production gives the spool to the container's postgres user; here the runner is not root.
    chmodSync(spoolDir, 0o777);
    ageCommand = join(work, 'age');
    writeFileSync(ageCommand, '#!/bin/sh\nexec cat\n');
    chmodSync(ageCommand, 0o755);

    container = await new PostgreSqlContainer(POSTGIS_IMAGE)
      .withBindMounts([{ source: spoolDir, target: '/wal-spool' }])
      .withCommand([
        'postgres',
        ...['archive_mode=on', 'archive_timeout=5', productionArchiveCommand()].flatMap((s) => [
          '-c',
          s,
        ]),
      ])
      .start();
    const databaseUrl = `${container.getConnectionUri()}?sslmode=disable`;
    await execFileAsync(dbmateBin, ['--no-dump-schema', 'up'], {
      cwd: serverDir,
      env: { ...process.env, DATABASE_URL: databaseUrl },
    });
    pool = new Pool({ connectionString: databaseUrl, max: 2 });
    connection = {
      execPrefix: ['docker', 'exec', '-i', container.getId()],
      user: container.getUsername(),
      database: container.getDatabase(),
    };
  }, 300_000);

  afterAll(async () => {
    await pool?.end();
    await container?.stop();
    if (work !== undefined) rmSync(work, { recursive: true, force: true });
  });

  async function ship() {
    // The spooled files belong to the container's postgres; production ships as root.
    await docker('exec', container.getId(), 'sh', '-c', 'chmod a+r /wal-spool/*.gz || true');
    return runWalShip({
      database: createPsqlWalDatabase(runner, connection),
      spool: createFsWalSpool(runner, {
        spoolDir: join(work, 'spool'),
        stagingDir: join(work, 'staging'),
        ageRecipient: 'age1standin',
        ageCommand,
      }),
      writer: store(),
      ledger: createFsWalLedger(join(work, 'wal-archive.json')),
      clock: systemClock,
    });
  }

  async function addAccount(timezone: string): Promise<number> {
    await pool.query('INSERT INTO accounts (timezone) VALUES ($1)', [timezone]);
    const { rows } = await pool.query<{ ms: string }>(
      'SELECT ceil(extract(epoch FROM clock_timestamp()) * 1000)::text AS ms',
    );
    return Number(rows[0]?.ms);
  }

  it('reads the cluster id a real segment carries, for when the database is down', async () => {
    const database = createPsqlWalDatabase(runner, connection);
    const spool = createFsWalSpool(runner, {
      spoolDir: join(work, 'spool'),
      stagingDir: join(work, 'staging'),
      ageRecipient: 'age1standin',
      ageCommand,
    });
    await pool.query("INSERT INTO accounts (timezone) VALUES ('Europe/Header')");
    await expect
      .poll(async () => (await spool.list()).length, { timeout: 60_000, interval: 500 })
      .toBeGreaterThan(0);
    await docker('exec', container.getId(), 'sh', '-c', 'chmod a+r /wal-spool/*.gz');
    const [first] = (await spool.list()).filter((file) => isWalSegmentName(file.fileName));
    expect(await spool.segmentSystemId(first?.fileName ?? '')).toBe(await database.systemId());
    await pool.query("DELETE FROM accounts WHERE timezone = 'Europe/Header'");
  }, 90_000);

  it('restores to the instant between two writes', async () => {
    // An erased account whose row version is still on disk when the base backup starts.
    await addAccount('Europe/Erased');
    await pool.query("DELETE FROM accounts WHERE timezone = 'Europe/Erased'");
    const base = await runBaseBackup({
      database: createPsqlWalDatabase(runner, connection),
      producer: createPgBaseBackupProducer(runner, {
        connection,
        stagingDir: join(work, 'staging'),
        ageRecipient: 'age1standin',
        ageCommand,
      }),
      writer: store(),
      ledger: createFsWalLedger(join(work, 'wal-archive.json')),
      clock: systemClock,
    });
    expect(base.bytes).toBeGreaterThan(0);
    const dead = await pool.query<{ n: string }>(
      "SELECT n_dead_tup AS n FROM pg_stat_user_tables WHERE relname = 'accounts'",
    );
    expect(dead.rows[0]?.n).toBe('0');

    const targetMs = (await addAccount('Europe/Kept')) + 50;
    await new Promise((resolve) => setTimeout(resolve, 1_000));
    const secondWriteMs = await addAccount('Europe/Later');
    await expect
      .poll(async () => (await ship()).recoveryPointMs ?? 0, { timeout: 60_000, interval: 1_000 })
      .toBeGreaterThanOrEqual(secondWriteMs);
    const settled = await ship();
    expect(settled.gapBefore).toBeNull();
    expect(settled.lagSeconds).toBeLessThan(WAL_LAG_WARN_SECONDS);

    const dataDir = join(work, 'restored');
    const summary = await runWalRestore(
      { targetMs, systemId: null },
      {
        reader: store(),
        workspace: createWalRestoreWorkspace(runner, {
          dataDir,
          workDir: join(work, 'downloads'),
          ageIdentityFile: '/dev/null',
          ageCommand,
        }),
      },
    );
    expect(summary).toMatchObject({ baseKey: base.key, gapAfter: null });

    const id = container.getId();
    await docker('cp', dataDir, `${id}:/tmp/restored`);
    await docker('exec', id, 'chown', '-R', 'postgres:postgres', '/tmp/restored');
    await docker('exec', id, 'chmod', '700', '/tmp/restored');
    await docker(
      ...['exec', '-u', 'postgres', id, 'sh', '-c'],
      'pg_ctl -D /tmp/restored -w -t 120 -l /tmp/restored.log -o "-p 5433 -c archive_mode=off" start' +
        ' || { cat /tmp/restored.log >&2; exit 1; }',
    );
    const psql = (sql: string) =>
      docker(
        ...['exec', id, 'psql', '-At', '-p', '5433', '-U', connection.user],
        ...['-d', connection.database, '-c', sql],
      );
    await expect
      .poll(() => psql('SELECT pg_is_in_recovery()'), { timeout: 60_000, interval: 500 })
      .toBe('f');
    expect(await psql('SELECT timezone FROM accounts ORDER BY timezone')).toBe('Europe/Kept');
  }, 240_000);
});
