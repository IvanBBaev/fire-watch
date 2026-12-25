import { describe, expect, it } from 'vitest';

import { VirtualClock } from '../ports/clock.js';
import type { GibsTileClient, GibsTileFetch } from '../ports/gibs-tile-client.js';
import {
  createGibsTileService,
  GIBS_FAILURE_TTL_MS,
  gibsTileTtlMs,
  isServedGibsTile,
  parseGibsTile,
  type GibsTileServiceOptions,
} from './gibs-tile.js';

const NOW = Date.parse('2026-08-20T12:00:00Z');
const TILE = { day: '2026-08-07', x: 292, y: 189 };
const HOUR = 3_600_000;

describe('parseGibsTile', () => {
  it('reads a day, a row and a column', () => {
    expect(parseGibsTile('2026-08-07', '189', '292.jpg')).toEqual(TILE);
  });

  it.each([
    ['2026-02-30', '189', '292.jpg'],
    ['2026-8-7', '189', '292.jpg'],
    ['2026-08-07', '0189', '292.jpg'],
    ['2026-08-07', '-1', '292.jpg'],
    ['2026-08-07', '189', '292'],
    ['2026-08-07', '189', '292.png'],
    ['2026-08-07', '189', '1e2.jpg'],
    ['..', '189', '292.jpg'],
    ['2026-08-07', '189/../..', '292.jpg'],
  ])('refuses %s/%s/%s', (day, y, x) => {
    expect(parseGibsTile(day, y, x)).toBeNull();
  });
});

describe('isServedGibsTile', () => {
  it('covers the polled box with one tile around it, and nothing further', () => {
    // 20–31°E is columns 284–300 and 46–39°N rows 182–195 at zoom 9.
    for (const [x, y] of [
      [283, 181],
      [301, 196],
    ] as const) {
      expect(isServedGibsTile({ ...TILE, x, y }, NOW)).toBe(true);
    }
    for (const [x, y] of [
      [282, 189],
      [302, 189],
      [292, 180],
      [292, 197],
    ] as const) {
      expect(isServedGibsTile({ ...TILE, x, y }, NOW)).toBe(false);
    }
  });

  it('serves days from the archive start to today', () => {
    const day = (value: string) => isServedGibsTile({ ...TILE, day: value }, NOW);
    expect(day('2019-11-30')).toBe(false);
    expect(day('2019-12-01')).toBe(true);
    expect(day('2026-08-20')).toBe(true);
    expect(day('2026-08-21')).toBe(false);
  });
});

describe('gibsTileTtlMs', () => {
  it('keeps a settled day for a week and a fresh one for an hour', () => {
    expect(gibsTileTtlMs('2026-08-07', NOW)).toBe(7 * 24 * HOUR);
    expect(gibsTileTtlMs('2026-08-18', NOW)).toBe(HOUR);
  });
});

function service(
  options: Partial<GibsTileServiceOptions> = {},
  answer: () => GibsTileFetch = () => ({ body: new Uint8Array(10), error: null }),
) {
  const clock = new VirtualClock(NOW);
  const calls: string[] = [];
  const client: GibsTileClient = {
    fetchTile({ day, x, y }) {
      calls.push(`${day}/${String(y)}/${String(x)}`);
      return Promise.resolve(answer());
    },
  };
  return { clock, calls, service: createGibsTileService({ client, clock, ...options }) };
}

describe('createGibsTileService', () => {
  it('shares one request between readers and then answers from memory', async () => {
    const { service: tiles, calls, clock } = service();
    await Promise.all([tiles.lookup(TILE), tiles.lookup(TILE)]);
    clock.advanceMs(HOUR);
    expect(await tiles.lookup(TILE)).toMatchObject({ ok: true, maxAgeMs: 7 * 24 * HOUR - HOUR });
    expect(calls).toHaveLength(1);
    clock.advanceMs(7 * 24 * HOUR);
    await tiles.lookup(TILE);
    expect(calls).toHaveLength(2);
  });

  it('evicts the least recently used tile once the byte cap is passed', async () => {
    const { service: tiles, calls } = service({ maxCacheBytes: 20 });
    const at = (x: number) => tiles.lookup({ ...TILE, x });
    await at(290);
    await at(291);
    await at(290);
    await at(292);
    expect(calls).toHaveLength(3);
    await at(290);
    expect(calls).toHaveLength(3);
    await at(291);
    expect(calls).toHaveLength(4);
  });

  it('stops at the hourly budget and at the in-flight cap', async () => {
    const budgeted = service({ upstreamBudget: 1 });
    await budgeted.service.lookup(TILE);
    const other = { ...TILE, x: 293 };
    expect(await budgeted.service.lookup(other)).toEqual({ ok: false, reason: 'budget_exhausted' });
    budgeted.clock.advanceMs(HOUR);
    expect(await budgeted.service.lookup(other)).toMatchObject({ ok: true });

    const capped = service({ maxInFlight: 1, maxQueued: 0 });
    const [first, second] = await Promise.all([
      capped.service.lookup(TILE),
      capped.service.lookup(other),
    ]);
    expect(first.ok).toBe(true);
    expect(second).toEqual({ ok: false, reason: 'budget_exhausted' });
  });

  it('queues past the in-flight cap and serves every queued tile, in order', async () => {
    const waiting: (() => void)[] = [];
    let running = 0;
    let peak = 0;
    const order: number[] = [];
    const tiles = createGibsTileService({
      clock: new VirtualClock(NOW),
      maxInFlight: 2,
      maxQueued: 3,
      client: {
        async fetchTile({ x }) {
          order.push(x);
          peak = Math.max(peak, ++running);
          await new Promise<void>((resolve) => waiting.push(resolve));
          running -= 1;
          // A thrown error must give its slot back too.
          if (x === 291) throw new Error('boom');
          return { body: new Uint8Array(1), error: null };
        },
      },
    });
    const lookups = [290, 291, 292, 293, 294, 295].map((x) => tiles.lookup({ ...TILE, x }));
    const settled = Promise.allSettled(lookups);
    expect(await lookups[5]).toEqual({ ok: false, reason: 'budget_exhausted' });
    for (let i = 0; i < 20; i += 1) {
      waiting.shift()?.();
      await new Promise((resolve) => setImmediate(resolve));
    }
    const results = await settled;
    expect(results.map((r) => (r.status === 'fulfilled' ? r.value.ok : 'threw'))).toEqual([
      true,
      'threw',
      true,
      true,
      true,
      false,
    ]);
    expect(order).toEqual([290, 291, 292, 293, 294]);
    expect(peak).toBe(2);
  });

  it('asks the client share only for a tile it must fetch, and spends nothing on a refusal', async () => {
    const { service: tiles, calls } = service({ upstreamBudget: 1 });
    expect(await tiles.lookup(TILE, () => false)).toEqual({
      ok: false,
      reason: 'client_budget_exhausted',
    });
    expect(calls).toHaveLength(0);
    expect(await tiles.lookup(TILE, () => true)).toMatchObject({ ok: true });
    expect(await tiles.lookup(TILE, () => false)).toMatchObject({ ok: true });
  });

  it('remembers a failure for a minute', async () => {
    const { service: tiles, calls, clock } = service({}, () => ({ body: null, error: 'down' }));
    expect(await tiles.lookup(TILE)).toEqual({
      ok: false,
      reason: 'upstream_failed',
      error: 'down',
    });
    await tiles.lookup(TILE);
    expect(calls).toHaveLength(1);
    clock.advanceMs(GIBS_FAILURE_TTL_MS);
    await tiles.lookup(TILE);
    expect(calls).toHaveLength(2);
  });
});
