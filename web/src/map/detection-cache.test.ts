import { describe, expect, it, vi } from 'vitest';
import type { Detection } from '../core/types.js';
import { createDetectionCache } from './detection-cache.js';

const event = { id: 'a', seq: 7 };
const newer = { ...event, seq: 8 };
const rows: readonly Detection[] = [
  {
    uid: 'd',
    sourceId: 's',
    observedAt: '2026-08-09T12:00:00Z',
    lat: 42,
    lon: 24,
    scanKm: null,
    trackKm: null,
  },
];

describe('detection cache', () => {
  it('caches a missing file only for the matching event version', async () => {
    const fetch = vi.fn().mockResolvedValueOnce([]).mockResolvedValueOnce(rows);
    const cache = createDetectionCache(2, fetch);
    await cache.load(event);
    expect(cache.get(event)).toEqual([]);
    expect(cache.load({ ...event })).toBeNull();
    expect(cache.get(newer)).toBeUndefined();
    await cache.load(newer);
    expect(cache.get(newer)).toEqual(rows);
    expect(cache.get(event)).toBeUndefined();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('ignores a delayed response for an earlier version', async () => {
    let release!: (value: readonly Detection[]) => void;
    const pending = new Promise<readonly Detection[]>((resolve) => {
      release = resolve;
    });
    const fetch = vi.fn().mockReturnValueOnce(pending).mockResolvedValueOnce(rows);
    const cache = createDetectionCache(2, fetch);
    const first = cache.load(event);
    expect(cache.load(event)).toBeNull();
    await cache.load(newer);
    release([]);
    await first;
    expect(cache.get(newer)).toEqual(rows);
    expect(cache.load(newer)).toBeNull();
  });

  it('retries transport failures and evicts the oldest fetched event', async () => {
    const fetch = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(rows);
    const cache = createDetectionCache(2, fetch);
    await cache.load(event);
    expect(cache.get(event)).toBeUndefined();
    await cache.load(event);
    await cache.load({ id: 'b', seq: 1 });
    await cache.load(newer);
    await cache.load({ id: 'c', seq: 3 });
    expect(cache.get({ id: 'b', seq: 1 })).toBeUndefined();
    expect(cache.get(newer)).toEqual(rows);
  });
});
