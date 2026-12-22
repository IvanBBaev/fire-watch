import { afterEach, describe, expect, it, vi } from 'vitest';

import { detailStateOf, detectionsUrl, requestDetectionSummary } from './use-detection-summary.js';

describe('detectionsUrl', () => {
  it('fills the template with the encoded id, or answers null when detail is off', () => {
    expect(detectionsUrl('/fixtures/detections/{id}.json', 'fw-2026-k9s2r')).toBe(
      '/fixtures/detections/fw-2026-k9s2r.json',
    );
    expect(detectionsUrl('/d/{id}', 'a/b')).toBe('/d/a%2Fb');
    expect(detectionsUrl(null, 'fw-2026-k9s2r')).toBeNull();
  });
});

describe('detailStateOf', () => {
  const id = 'fw-2026-q7f3d';
  it('is unavailable for a missing body, garbage or an empty collection', () => {
    expect(detailStateOf(null, id)).toEqual({ kind: 'unavailable' });
    expect(detailStateOf('nope', id)).toEqual({ kind: 'unavailable' });
    expect(detailStateOf({ features: [] }, id)).toEqual({ kind: 'unavailable' });
  });

  const copy = {
    type: 'FeatureCollection',
    event_id: id,
    features: [
      {
        properties: {
          uid: 'a',
          observed_at: '2026-08-09T11:45:00Z',
          source_id: 'firms:modis',
          frp_mw: 12,
        },
      },
    ],
  };
  afterEach(() => {
    vi.useRealTimers();
  });

  it.each(['headers', 'body'])(
    'stops stalled %s and ignores a late successful answer',
    async (stage) => {
      vi.useFakeTimers();
      let release!: () => void;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      const slow = vi.fn<typeof fetch>(async () => {
        if (stage === 'headers') await pending;
        const response = Response.json(copy);
        if (stage === 'body') {
          vi.spyOn(response, 'json').mockImplementation(async () => {
            await pending;
            return copy;
          });
        }
        return response;
      });
      const publish = vi.fn();
      requestDetectionSummary('/detail', id, publish, slow);
      await vi.advanceTimersByTimeAsync(14_999);
      expect(publish).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(1);
      expect(slow.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
      expect(publish).toHaveBeenCalledWith({ kind: 'unavailable' });
      release();
      await vi.advanceTimersByTimeAsync(1);
      expect(publish).toHaveBeenCalledTimes(1);
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  it('aborts a superseded request without publishing its result or timeout', async () => {
    vi.useFakeTimers();
    const publish = vi.fn();
    const previous = vi.fn<typeof fetch>(() => Promise.resolve(Response.json(copy)));
    const stop = requestDetectionSummary('/detail', id, publish, previous);
    stop();
    expect(previous.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    requestDetectionSummary('/detail', id, publish, () => Promise.resolve(Response.json(copy)));
    await vi.advanceTimersByTimeAsync(1);
    expect(vi.getTimerCount()).toBe(0);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(publish).toHaveBeenCalledTimes(1);
    expect(publish).toHaveBeenCalledWith(detailStateOf(copy, id));
  });

  it('rejects a different event even with parseable detections', () => {
    expect(detailStateOf(copy, 'fw-2026-x4k6m')).toEqual({ kind: 'unavailable' });
  });

  it('is ready with a summary for parseable detections', () => {
    const state = detailStateOf(copy, id);
    expect(state.kind).toBe('ready');
    if (state.kind === 'ready')
      expect(state.summary.sensors).toEqual([{ sourceId: 'firms:modis', detections: 1 }]);
  });
});
