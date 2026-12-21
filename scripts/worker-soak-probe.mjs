// Loaded only by the isolated worker child. No query text or connection strings cross IPC.
import { subscribe } from 'node:diagnostics_channel';
import { monitorEventLoopDelay } from 'node:perf_hooks';

if (!process.send || process.env.FIRE_WATCH_ENVIRONMENT !== 'soak')
  throw new Error('Use worker-soak.mjs');

let connections = 0;
let peakConnections = 0;
let overlaps = 0;
const held = new Map();
const locked = {};
const loops = {};
const lag = monitorEventLoopDelay({ resolution: 20 });
lag.enable();

subscribe('fire-watch.connections', (delta) => {
  connections += delta;
  peakConnections = Math.max(peakConnections, connections);
});
subscribe('fire-watch.locked-runs', ({ loop, delta }) => {
  const count = (held.get(loop) ?? 0) + delta;
  held.set(loop, count);
  if (delta > 0) locked[loop] = (locked[loop] ?? 0) + 1;
  if (count > 1 || count < 0) overlaps++;
});
subscribe('fire-watch.cycles', ({ loop, intervalMs, durationMs, failed }) => {
  if (intervalMs !== undefined) {
    loops[loop] = { intervalMs, runs: 0, failures: 0, overruns: 0, longestMs: 0 };
    return;
  }
  const stats = loops[loop];
  stats.runs++;
  if (failed) stats.failures++;
  if (durationMs > stats.intervalMs) stats.overruns++;
  stats.longestMs = Math.max(stats.longestMs, durationMs);
});

function sample() {
  process.send({
    rssBytes: process.memoryUsage.rss(),
    lagP99Ms: Math.max(0, lag.percentile(99) / 1e6 - 20),
    peakConnections,
    overlaps,
    locked,
    loops,
  });
}
const timer = setInterval(sample, 30000);
timer.unref();
await import('../server/dist/app/worker.js');
clearInterval(timer);
lag.disable();
sample();
