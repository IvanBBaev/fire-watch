// The Docker stages of verify:full run serially, in separate processes from verify.
// Keep the integration report outside the checkout and never migrate a caller's database.
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('../', import.meta.url);
const server = new URL('server/', root);
const require = createRequire(new URL('package.json', server));
const { PostgreSqlContainer } = require('@testcontainers/postgresql');

async function integration() {
  const dir = await mkdtemp(join(tmpdir(), 'fire-watch-verify-'));
  try {
    const report = join(dir, 'integration.json');
    const env = { ...process.env, FIRE_WATCH_REQUIRE_DOCKER: '1' };
    delete env.DATABASE_URL;
    execFileSync(
      'pnpm',
      [
        'exec',
        'vitest',
        'run',
        '--project',
        'integration',
        '--reporter=default',
        '--reporter=json',
        '--outputFile.json=' + report,
      ],
      { cwd: root, env, stdio: 'inherit' },
    );
    const result = JSON.parse(await readFile(report, 'utf8'));
    const { numTotalTests, numPassedTests, numPendingTests, numTodoTests } = result;
    if (
      !Number.isSafeInteger(numTotalTests) ||
      numTotalTests < 1 ||
      numPassedTests !== numTotalTests ||
      numPendingTests !== 0 ||
      numTodoTests !== 0
    ) {
      throw new Error(
        'Integration requires a nonempty suite with every test passing and no skips or todos',
      );
    }
    console.log(`Integration: ${numPassedTests}/${numTotalTests} passed, no skips or todos.`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

async function verifyTypes() {
  const image = process.env.FIRE_WATCH_PG_IMAGE ?? 'postgis/postgis:16-3.4';
  const db = await new PostgreSqlContainer(image)
    .withPassword(randomBytes(24).toString('hex'))
    .start();
  try {
    const env = {
      PATH: process.env.PATH,
      HOME: process.env.HOME,
      DATABASE_URL: db.getConnectionUri() + '?sslmode=disable',
    };
    const run = (...args) =>
      execFileSync('pnpm', ['run', ...args], { cwd: server, env, stdio: 'inherit' });
    run('db:migrate');
    // Reuse the production generator flags, but compare without overwriting local edits.
    run('db:codegen', '--verify');
  } finally {
    await db.stop();
  }
}

await integration();
await verifyTypes();
