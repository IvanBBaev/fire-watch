import { channel } from 'node:diagnostics_channel';

import { describe, expect, it } from 'vitest';

import { VirtualClock } from '../core/ports/clock.js';
import { runRepeatedly } from '../core/scheduler/repeating-job.js';
import { createProcessMetrics, observeLoop } from './metrics-wiring.js';

const AT = Date.parse('2026-09-25T10:00:00Z');

describe('scheduler reporting', () => {
  it('distinguishes a thrown null from a successful void run in metrics and diagnostics', async () => {
    const registry = createProcessMetrics();
    const clock = new VirtualClock(AT);
    const stop = new AbortController();
    const cycles = channel('fire-watch.cycles');
    const events: unknown[] = [];
    const capture = (event: unknown) => {
      events.push(event);
    };
    cycles.subscribe(capture);
    try {
      const stats = await runRepeatedly({
        clock,
        intervalMs: 10000,
        signal: stop.signal,
        sleeper: {
          sleep(ms) {
            clock.advanceMs(ms);
            return Promise.resolve();
          },
        },
        run: () => {
          if (clock.now() === AT) {
            const thrown: unknown = null;
            throw thrown;
          }
          stop.abort();
          return Promise.resolve();
        },
        report: observeLoop(
          registry,
          'identity',
          () => {},
          () => {},
        ),
      });
      expect(stats).toMatchObject({ runs: 2, failures: 1 });
      const text = await registry.render();
      expect(text).toContain('fw_loop_runs_total{loop="identity",outcome="error"} 1\n');
      expect(text).toContain('fw_loop_runs_total{loop="identity",outcome="ok"} 1\n');
      expect(events).toEqual([
        { loop: 'identity', intervalMs: 10000 },
        { loop: 'identity', durationMs: 0, failed: true },
        { loop: 'identity', durationMs: 0, failed: false },
      ]);
    } finally {
      cycles.unsubscribe(capture);
    }
  });
});
