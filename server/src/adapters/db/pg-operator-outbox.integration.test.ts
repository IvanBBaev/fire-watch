/**
 * The operator outbox against a real Postgres (TASKS J1; migration 064), as
 * `fire_watch_app` so the grants are covered: a canary travels from the monitor's side to
 * the dispatcher's and back, a failed send comes due later, and a restart resumes the
 * outstanding probe.
 */

import { execFile, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { Pool } from 'pg';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { epochMsFromIso } from '../../core/ports/clock.js';
import { createPgOperatorOutbox } from './pg-operator-outbox.js';
import { createPgPool } from './pg-pool.js';

const execFileAsync = promisify(execFile);

const POSTGIS_IMAGE = process.env['FIRE_WATCH_PG_IMAGE'] ?? 'postgis/postgis:16-3.4';

const serverDir = fileURLToPath(new URL('../../../', import.meta.url));
const dbmateBin = fileURLToPath(new URL('../../../node_modules/.bin/dbmate', import.meta.url));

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
  throw new Error(
    'FIRE_WATCH_REQUIRE_DOCKER=1 but no Docker daemon is reachable. The operator ' +
      'outbox is only ever executed against Postgres here, so skipping it in CI is a false green.',
  );
}

const T = epochMsFromIso('2026-10-27T10:00:00.000Z');

describe.skipIf(!hasDocker)('pg operator outbox', () => {
  let container: StartedPostgreSqlContainer;
  let databaseUrl: string;
  let pool: ReturnType<typeof createPgPool>;
  let admin: Pool;

  beforeAll(async () => {
    container = await new PostgreSqlContainer(POSTGIS_IMAGE).start();
    databaseUrl = `${container.getConnectionUri()}?sslmode=disable`;
    await execFileAsync(dbmateBin, ['--no-dump-schema', 'up'], {
      cwd: serverDir,
      env: { ...process.env, DATABASE_URL: databaseUrl },
    });
    pool = createPgPool({
      databaseUrl,
      role: 'fire_watch_app',
      applicationName: 'operator-outbox-it',
      max: 2,
    });
    admin = new Pool({ connectionString: databaseUrl, max: 1 });
  }, 300_000);

  afterAll(async () => {
    await Promise.all([pool?.end(), admin?.end()]);
    await container?.stop();
  });

  beforeEach(() => admin.query('TRUNCATE operator_outbox'));

  it('carries a canary from injection to acknowledgement', async () => {
    const outbox = createPgOperatorOutbox(pool);
    const probe = await outbox.inject(T);
    expect(probe.injectedAt).toBe(T);
    expect(await outbox.observe(probe.probeId)).toBeNull();
    expect(await outbox.claim(T)).toEqual({ id: probe.probeId, kind: 'canary' });
    await outbox.acknowledge(probe.probeId, T + 2_500);
    expect(await outbox.observe(probe.probeId)).toBe(T + 2_500);
    expect(await outbox.claim(T + 3_600_000)).toBeNull();
  });

  it('backs a claimed row off 20 s, then 40 s, capped at 5 min', async () => {
    const outbox = createPgOperatorOutbox(pool);
    await outbox.inject(T);
    let due = T;
    for (const seconds of [20, 40, 80, 160, 300, 300]) {
      expect(await outbox.claim(due)).not.toBeNull();
      due += seconds * 1000;
      expect(await outbox.claim(due - 1)).toBeNull();
    }
  });

  it('gives a due row to one of two concurrent senders', async () => {
    const outbox = createPgOperatorOutbox(pool);
    await outbox.inject(T);
    const claims = await Promise.all([outbox.claim(T), outbox.claim(T)]);
    expect(claims.filter((claim) => claim !== null)).toHaveLength(1);
  });

  it('resumes an outstanding probe with its age, and drops one older than a day', async () => {
    const outbox = createPgOperatorOutbox(pool);
    const probe = await outbox.inject(T);
    await outbox.recordFailure(probe.probeId, 'x'.repeat(2_000));
    expect(await outbox.inject(T + 60_000)).toEqual(probe);

    const later = T + 25 * 3_600_000;
    const next = await outbox.inject(later);
    expect(next.injectedAt).toBe(later);
    expect(next.probeId).not.toBe(probe.probeId);
    const { rows } = await admin.query('SELECT id FROM operator_outbox');
    expect(rows).toHaveLength(1);
  });
});
