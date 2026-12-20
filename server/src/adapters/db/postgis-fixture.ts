import { execFile, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { Client, Pool } from 'pg';

export const postgisImage = process.env['FIRE_WATCH_PG_IMAGE'] ?? 'postgis/postgis:16-3.4';

export function dockerAvailable(): boolean {
  try {
    execFileSync('docker', ['info'], { stdio: 'ignore', timeout: 15_000 });
    return true;
  } catch (error) {
    if (process.env['FIRE_WATCH_REQUIRE_DOCKER'] === '1') throw error;
    return false;
  }
}

/** Provision fixtures as the owner and exercise the adapters with runtime grants. */
export async function migratePostgis(uri: string) {
  const connectionString = uri + '?sslmode=disable';
  await promisify(execFile)(
    fileURLToPath(new URL('../../../node_modules/.bin/dbmate', import.meta.url)),
    ['--no-dump-schema', 'up'],
    {
      cwd: fileURLToPath(new URL('../../../', import.meta.url)),
      env: { ...process.env, DATABASE_URL: connectionString },
    },
  );
  const db = new Client({ connectionString });
  await db.connect();
  const pool = new Pool({ connectionString, max: 2, options: '-c role=fire_watch_app' });
  return { db, pool };
}
