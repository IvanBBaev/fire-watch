// Build @fire-watch/server first. Run with Docker: node scripts/worker-soak.mjs [seconds].
// Only a disposable Testcontainers database and a loopback fixture server are used.
import { fork, execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { systemClock } from '../server/dist/adapters/clock/system-clock.js';
import { WORKER_CONNECTIONS } from '../server/dist/app/pool-budget.js';

const seconds = Number(process.argv[2] ?? 21600);
if (!Number.isSafeInteger(seconds) || seconds < 5 || seconds > 86400)
  throw new RangeError('Expected 5 to 86400 seconds');
const server = new URL('../server/', import.meta.url);
const require = createRequire(new URL('package.json', server));
const { PostgreSqlContainer } = require('@testcontainers/postgresql');
const { Client } = require('pg');
const image = process.env.FIRE_WATCH_PG_IMAGE ?? 'postgis/postgis:16-3.4';
const sample = await readFile(
  new URL('src/adapters/firms/__fixtures__/J1_VIIRS_C2_Europe_24h.sample.csv', server),
  'utf8',
);
let requests = 0;
const feed = createServer((request, response) => {
  const satellite = request.url.includes('J1_') ? 'N20' : request.url.includes('J2_') ? 'N21' : 'N';
  const instant = new Date(systemClock.now() - 10 * 60000).toISOString();
  const stamp =
    instant.slice(0, 10) + ',' + instant.slice(11, 16).replace(':', '') + ',' + satellite;
  requests++;
  response.writeHead(200, { 'content-type': 'text/csv' });
  response.end(sample.replaceAll(/\d{4}-\d{2}-\d{2},\d{4},N20/g, stamp));
});

const container = await new PostgreSqlContainer(image)
  .withPassword(randomBytes(24).toString('hex'))
  .start();
let db;
let child;
try {
  const uri = container.getConnectionUri() + '?sslmode=disable';
  await promisify(execFile)(
    fileURLToPath(new URL('node_modules/.bin/dbmate', server)),
    ['--no-dump-schema', 'up'],
    {
      cwd: server,
      env: { PATH: process.env.PATH, DATABASE_URL: uri },
    },
  );
  db = new Client({ connectionString: uri });
  // Losing Postgres ends the run. Say so in the log instead of dying on an unhandled event.
  db.on('error', (error) => {
    console.log(
      JSON.stringify({
        aborted: new Date(systemClock.now()),
        reason: error.message,
        passed: false,
      }),
    );
    process.exitCode = 1;
    child?.kill('SIGTERM');
  });
  await db.connect();
  const {
    rows: [versions],
  } = await db.query(
    "SELECT current_setting('server_version') AS postgres, postgis_lib_version() AS postgis",
  );
  feed.listen(0, '127.0.0.1');
  await once(feed, 'listening');
  const start = performance.now();
  console.log(
    JSON.stringify({
      started: new Date(systemClock.now()),
      seconds,
      image,
      ...versions,
      budget: WORKER_CONNECTIONS,
    }),
  );
  child = fork(new URL('worker-soak-probe.mjs', import.meta.url), [], {
    execArgv: [],
    stdio: ['ignore', 'ignore', 'ignore', 'ipc'],
    env: {
      DATABASE_URL: uri,
      FIRE_WATCH_ENVIRONMENT: 'soak',
      FIRE_WATCH_FIRMS_MODE: 'keyless',
      FIRE_WATCH_FIRMS_KEYLESS_BASE_URL: `http://127.0.0.1:${feed.address().port}`,
    },
  });
  const stop = () => child.kill('SIGTERM');
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  const timer = setTimeout(stop, seconds * 1000);
  timer.unref();
  let last;
  let peakRss = 0;
  let previous = start;
  let maxGapSeconds = 0;
  const rss = [];
  const heap = [];
  child.on('message', (data) => {
    const now = performance.now();
    maxGapSeconds = Math.max(maxGapSeconds, (now - previous) / 1000);
    previous = now;
    rss.push(data.rssBytes);
    heap.push(data.heapUsedBytes);
    last = data;
    peakRss = Math.max(peakRss, data.rssBytes);
    console.log(
      JSON.stringify({
        elapsed: Math.round((performance.now() - start) / 1000),
        requests,
        ...data,
      }),
    );
  });
  const [code] = await once(child, 'close');
  clearTimeout(timer);
  const {
    rows: [counts],
  } = await db.query(
    'SELECT (SELECT count(*)::int FROM detections) AS detections, (SELECT count(*)::int FROM ingest_batches) AS batches',
  );
  const elapsed = (performance.now() - start) / 1000;
  // Compare equal windows after warm-up. Leave the stability judgment to the
  // report rather than silently inventing an RSS threshold.
  const window = Math.max(1, Math.floor(rss.length / 6));
  const median = (values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)];
  const earlyRss = median(rss.slice(window, 2 * window));
  const lateRss = median(rss.slice(-window));
  // The OS can page RSS out and back in. The lowest heap in each window is what survives
  // garbage collection, so growth here separates a leak from paging.
  const earlyHeapFloor = Math.min(...heap.slice(window, 2 * window));
  const lateHeapFloor = Math.min(...heap.slice(-window));
  const required = [
    'ingest',
    'identity',
    'fire_outlines',
    'lag_histograms',
    'monitors',
    'qa_weekly_report',
    'erasure_purge',
  ];
  const passed =
    code === 0 &&
    elapsed >= seconds &&
    counts.detections > 0 &&
    last?.peakConnections > 0 &&
    last.peakConnections <= WORKER_CONNECTIONS &&
    last.overlaps === 0 &&
    last.poolWait.checkouts > 0 &&
    last.poolWait.failed === 0 &&
    last.locked.ingest === last.loops.ingest?.runs &&
    last.locked.ingest > 0 &&
    required.every((name) => last.loops[name]?.runs > 0) &&
    requests >= 3 * last.locked.ingest &&
    Object.values(last.loops).every((loop) => loop.runs > 0 && !loop.failures);
  console.log(
    JSON.stringify({
      finished: new Date(systemClock.now()),
      elapsed,
      code,
      passed,
      peakRss,
      earlyRss,
      lateRss,
      earlyHeapFloor,
      lateHeapFloor,
      maxGapSeconds,
      samples: rss.length,
      requests,
      ...counts,
    }),
  );
  if (!passed) process.exitCode = 1;
} finally {
  if (child?.exitCode === null && !child.killed) child.kill('SIGTERM');
  feed.close();
  try {
    await db?.end();
  } finally {
    await container.stop();
  }
}
