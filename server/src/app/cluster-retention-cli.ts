import { retainClusters } from '../adapters/db/pg-cluster-retention.js';
import { createPgPool } from '../adapters/db/pg-pool.js';
import { canonicalJson } from '../core/determinism/canonical-json.js';
import { parseClusterRetentionArgs } from './cluster-retention-config.js';
import { ConfigError, readRole } from './config.js';
import { processLog } from './logging.js';

const log = processLog();
async function main() {
  const request = parseClusterRetentionArgs(process.argv.slice(2));
  const databaseUrl = process.env['DATABASE_URL'];
  if (!databaseUrl) throw new ConfigError('DATABASE_URL is required');
  const pool = createPgPool({
    databaseUrl,
    role: readRole(process.env['FIRE_WATCH_DB_ROLE']?.trim()),
    applicationName: 'cluster-retention',
  });
  try {
    const result = await retainClusters(pool, request);
    log.line(canonicalJson({ ...request, ...result }));
    return result.ready ? 0 : 1;
  } finally {
    await pool.end();
  }
}
process.exitCode = await main().catch((error: unknown) => {
  log.fatal(error);
  return error instanceof ConfigError ? 2 : 1;
});
