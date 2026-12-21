import { execFile } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { PostgreSqlContainer } from '@testcontainers/postgresql';
import { describe, expect, it } from 'vitest';

import { dockerAvailable, postgisImage } from '../adapters/db/postgis-fixture.js';

const server = fileURLToPath(new URL('../../', import.meta.url));
const migrations = join(server, 'db/migrations');

// CI checks out only HEAD. Keep the previous release's file list in-tree so
// the check never silently falls back to an empty database in a shallow clone.
describe.skipIf(!dockerAvailable())('migration order from the release baseline', () => {
  it('rejects a late version and applies the candidate with dbmate strict mode', async () => {
    const entries = (await readFile(join(server, 'db/migration-baseline.txt'), 'utf8'))
      .trim()
      .split(/\r?\n/);
    const baseline = entries.map((entry) => entry.slice(entry.indexOf(' ') + 1));
    const files = (await readdir(migrations)).filter((name) => name.endsWith('.sql'));
    expect(baseline.length).toBeGreaterThan(0);
    expect(files).toEqual(expect.arrayContaining(baseline));
    // Compare the actual SQL bytes with the tagged tree before replaying it.
    const { stdout } = await promisify(execFile)(
      'git',
      ['hash-object', '--no-filters', '--', ...baseline],
      { cwd: migrations },
    );
    expect(stdout.trim().split(/\r?\n/)).toEqual(entries.map((entry) => entry.split(' ')[0]));
    const versions = files.map((name) => Number(/^(\d+)_/.exec(name)?.[1]));
    expect(versions.every(Number.isSafeInteger)).toBe(true);
    expect(new Set(versions).size).toBe(files.length);

    const root = await mkdtemp(join(tmpdir(), 'fw-migration-order-'));
    try {
      const previous = join(root, 'previous');
      await mkdir(previous);
      for (const file of baseline) await copyFile(join(migrations, file), join(previous, file));
      const container = await new PostgreSqlContainer(postgisImage).start();
      try {
        const up = (dir: string) =>
          promisify(execFile)(
            join(server, 'node_modules/.bin/dbmate'),
            ['--no-dump-schema', '--migrations-dir', dir, 'up', '--strict'],
            {
              cwd: server,
              env: {
                ...process.env,
                DATABASE_URL: container.getConnectionUri() + '?sslmode=disable',
              },
            },
          );
        await up(previous);
        // A missing lower version must fail even if its SQL is valid.
        await writeFile(
          join(previous, '000_late.sql'),
          '-- migrate:up\nSELECT 1;\n-- migrate:down\nSELECT 1;\n',
        );
        await expect(up(previous)).rejects.toThrow(/out of order/i);
        await up(migrations);
      } finally {
        await container.stop();
      }
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  });
});
