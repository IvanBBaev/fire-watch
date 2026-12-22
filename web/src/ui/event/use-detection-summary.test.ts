import { describe, expect, it } from 'vitest';

import { detailStateOf, detectionsUrl } from './use-detection-summary.js';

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
