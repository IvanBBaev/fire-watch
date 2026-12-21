import { alertArmedSnapshot } from '../adapters/db/pg-alert-armed.js';
import { createPgPool } from '../adapters/db/pg-pool.js';
import { canonicalJson } from '../core/determinism/canonical-json.js';
import { ConfigError, readRole } from './config.js';

async function main() {
  if (process.argv.length !== 2) throw new ConfigError('alert-armed accepts no arguments');
  const databaseUrl = process.env['DATABASE_URL'];
  if (!databaseUrl) throw new ConfigError('DATABASE_URL is required');
  const pool = createPgPool({
    databaseUrl,
    role: readRole(process.env['FIRE_WATCH_DB_ROLE']?.trim()),
    applicationName: 'fire-watch-alert-armed',
  });
  try {
    process.stdout.write(canonicalJson(await alertArmedSnapshot(pool)) + '\n');
  } finally {
    await pool.end();
  }
}
try {
  await main();
} catch (error) {
  const invalid = error instanceof ConfigError;
  process.stderr.write(
    invalid
      ? 'Check DATABASE_URL, FIRE_WATCH_DB_ROLE and arguments.\n'
      : 'K1 measurement failed.\n',
  );
  process.exitCode = invalid ? 2 : 1;
}
