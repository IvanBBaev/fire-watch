import {
  DISPATCH_ROWS_PER_TICK,
  DISPATCH_TICK_SECONDS,
  IDENTITY_BATCHES_PER_CYCLE,
} from '../core/monitoring/meta-alert-params.js';
import { DISPATCH_BATCH_SIZE, DISPATCH_INTERVAL_MS } from './dispatch-wiring.js';
import { IDENTITY_MAX_BATCHES_PER_CYCLE } from './identity-wiring.js';
import { describe, expect, it, vi } from 'vitest';

import type { MonitorCycleReport } from '../core/monitoring/monitor-cycle.js';
import type { JobRun } from '../core/scheduler/repeating-job.js';
import { loadConfig, type Environment } from './config.js';
import { createProcessMetrics, monitorObserver, observeLoop } from './metrics-wiring.js';
import { VirtualClock } from '../core/ports/clock.js';
import {
  createMonitorHealth,
  MONITOR_INTERVAL_MS,
  reportMonitorCycle,
  wireMonitors,
} from './monitor-wiring.js';

// A closed port: the wiring must be buildable without anything being reachable.
const ENV: Environment = {
  DATABASE_URL: 'postgres://fire_watch:hunter2@127.0.0.1:1/fire_watch',
  FIRMS_MAP_KEY: 'testtesttesttesttesttesttesttest',
};

const REPORT: MonitorCycleReport = {
  at: '2026-09-23T10:00:00Z',
  advanced: true,
  readings: {
    outbox_queue_oldest_seconds: { value: 661, status: 'paging', page_above: 600 },
    outbox_pending_rows: { value: 3, status: 'unarmed', page_above: null },
    outbox_claimed_rows: { value: 0, status: 'unarmed', page_above: null },
    outbox_claimed_oldest_seconds: { value: 0, status: 'unarmed', page_above: null },
    outbox_awaiting_approval_oldest_seconds: { value: 0, status: 'unarmed', page_above: null },
    identity_pending_batches: { value: 0, status: 'unarmed', page_above: null },
    identity_oldest_pending_seconds: { value: 0, status: 'unarmed', page_above: null },
    canary_round_trip_seconds: { value: null, status: 'unarmed', page_above: null },
  },
  transitions: [{ key: 'outbox_queue_oldest_seconds', to: 'page' }],
  paging: ['outbox_queue_oldest_seconds'],
};

const run = (
  value: MonitorCycleReport | undefined,
  error: unknown = null,
): JobRun<MonitorCycleReport> => ({ startedAt: 0, finishedAt: 1_000, value, error });

function lines(value: JobRun<MonitorCycleReport>): string[] {
  const out: string[] = [];
  reportMonitorCycle(value, { writeLine: (line) => out.push(line) });
  return out;
}

describe('wireMonitors', () => {
  it('builds without connecting, and pages nobody without a heartbeat URL', async () => {
    const wiring = wireMonitors(loadConfig(ENV, 'fire-watch-test'));
    expect(wiring.paging).toBe(false);
    expect(typeof wiring.cycle.runOnce).toBe('function');
    await wiring.close();
  });

  it('attaches the healthchecks pager when the heartbeat URL is configured', async () => {
    const wiring = wireMonitors(
      loadConfig(
        { ...ENV, FIRE_WATCH_HEARTBEAT_URL: 'https://hc-ping.example/0000-not-a-real-key' },
        'fire-watch-test',
      ),
    );
    expect(wiring.paging).toBe(true);
    await wiring.close();
  });

  it('runs once a minute', () => {
    expect(MONITOR_INTERVAL_MS).toBe(60_000);
  });
});

describe('reportMonitorCycle', () => {
  it('writes one canonical line with the transitions lifted to a top-level pages field', () => {
    const [line, ...rest] = lines(run(REPORT));
    expect(rest).toEqual([]);
    const parsed = JSON.parse(line ?? '') as Record<string, unknown>;
    expect(Object.keys(parsed)).toEqual(['meta_alerts', 'pages']);
    expect(parsed['pages']).toEqual([{ key: 'outbox_queue_oldest_seconds', to: 'page' }]);
    expect(parsed['meta_alerts']).not.toHaveProperty('transitions');
  });

  it('omits pages on a quiet cycle', () => {
    const [line] = lines(run({ ...REPORT, transitions: [] }));
    expect(Object.keys(JSON.parse(line ?? '') as object)).toEqual(['meta_alerts']);
  });

  it('names the error of a failed cycle', () => {
    expect(lines(run(undefined, new Error('db down')))).toEqual([
      '{"meta_alerts_failed":{"at":1000,"error":"db down"}}',
    ]);
  });
});

describe('createMonitorHealth', () => {
  it('keeps health and paging current when the loop counter fails', async () => {
    const registry = createProcessMetrics();
    const health = createMonitorHealth(new VirtualClock(1_000), MONITOR_INTERVAL_MS);
    const observe = monitorObserver(registry);
    const onError = vi.fn();
    const report = vi.fn();
    const wrapped = observeLoop<MonitorCycleReport>(
      registry,
      'monitors',
      report,
      onError,
      (job) => {
        health.observe(job);
        observe(job);
      },
    );
    await wrapped(run({ ...REPORT, transitions: [], paging: [] }));
    expect(health.verdict().statusCode).toBe(200);

    vi.spyOn(registry, 'incCounter').mockImplementation(() => {
      throw new Error('counter unavailable');
    });
    await wrapped(run(REPORT));
    expect(health.verdict()).toMatchObject({
      statusCode: 500,
      body: { status: 'paging', paging: REPORT.paging },
    });
    await wrapped(run(undefined, new Error('db down')));
    expect(health.verdict().body.status).toBe('failed');
    expect(await registry.render()).not.toContain('fw_meta_alert_paging');
    expect(onError).toHaveBeenCalledTimes(2);
    expect(report).toHaveBeenCalledTimes(3);
  });

  it('starts, follows the last run and goes stale when the loop stops', () => {
    const clock = new VirtualClock('2026-09-23T10:00:00Z');
    const health = createMonitorHealth(clock, MONITOR_INTERVAL_MS);
    expect(health.verdict()).toMatchObject({ statusCode: 200, body: { status: 'starting' } });

    const t = clock.now();
    health.observe({ startedAt: t, finishedAt: t, value: REPORT, error: null });
    expect(health.verdict()).toMatchObject({
      statusCode: 500,
      body: { status: 'paging', paging: ['outbox_queue_oldest_seconds'] },
    });

    health.observe({ startedAt: t, finishedAt: t, value: undefined, error: new Error('x') });
    expect(health.verdict().body.status).toBe('failed');

    health.observe({
      startedAt: t,
      finishedAt: t,
      value: { ...REPORT, transitions: [], paging: [] },
      error: null,
    });
    expect(health.verdict()).toMatchObject({ statusCode: 200, body: { status: 'ok' } });

    clock.advanceMs(3 * MONITOR_INTERVAL_MS + 1);
    expect(health.verdict()).toMatchObject({ statusCode: 500, body: { status: 'stale' } });
  });
});

describe('meta-alert capacity thresholds (J1, R5-SRE-8)', () => {
  it('restate the dispatch and identity capacities the worker actually ships', () => {
    // core cannot import app, so the params copy these; this keeps the copies honest.
    expect(DISPATCH_ROWS_PER_TICK).toBe(DISPATCH_BATCH_SIZE);
    expect(DISPATCH_TICK_SECONDS * 1000).toBe(DISPATCH_INTERVAL_MS);
    expect(IDENTITY_BATCHES_PER_CYCLE).toBe(IDENTITY_MAX_BATCHES_PER_CYCLE);
  });
});
