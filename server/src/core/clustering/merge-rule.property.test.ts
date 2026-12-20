import fc from 'fast-check';
import { expect, it } from 'vitest';

import { epochMsFromIso, isoFromEpochMs } from '../ports/clock.js';
import { CLUSTERING_PARAMS } from './clustering-params.js';
import { clusterBatch, emptyState } from './engine.js';
import type { ClusteringDetection } from './types.js';

const now = epochMsFromIso('2026-08-15T12:00:00Z');

// Two groups separated by 1.56–2.22 km, each within the VIIRS 1.25 km radius
// of the final bridge. Vary start times and member counts, including ties.
const group = fc.record({
  size: fc.integer({ min: 1, max: 5 }),
  minutesAgo: fc.integer({ min: 1, max: 6 }),
  offset: fc.integer({ min: 700, max: 1000 }),
});

const batch = fc.tuple(group, group).map(([south, north]) => {
  const detections: ClusteringDetection[] = [];
  function add(lat: number, minutesAgo: number): void {
    detections.push({
      detectionUid: 'viirs-' + String(detections.length),
      source: 'firms:viirs:snpp',
      availableAt: now + detections.length,
      acqTsIso: isoFromEpochMs(now - minutesAgo * 60_000),
      latCanonical: (41.91 + lat / 100_000).toFixed(5),
      lonCanonical: '23.50000',
      scanKm: null,
      trackKm: null,
    });
  }
  for (let i = 0; i < south.size; i++) add(-south.offset, south.minutesAgo);
  for (let i = 0; i < north.size; i++) add(north.offset, north.minutesAgo);
  add(0, 0);
  return detections;
});

function run(detections: ClusteringDetection[], state = emptyState()) {
  return clusterBatch({ detections, state, now: now + 100, config: CLUSTERING_PARAMS });
}

it('keeps the same survivor, aliases and assignments in every input order', () => {
  const permuted = batch.chain((rows) =>
    fc
      .shuffledSubarray(rows, { minLength: rows.length, maxLength: rows.length })
      .map((shuffled) => ({ rows, shuffled })),
  );
  fc.assert(
    fc.property(permuted, ({ rows, shuffled }) => {
      const first = run(rows);
      expect(first.merges).toHaveLength(1);
      expect(run(shuffled)).toEqual(first);
    }),
    { numRuns: 250 },
  );
});

it('replaying a merged batch cannot merge twice or add members', () => {
  fc.assert(
    fc.property(batch, (rows) => {
      const first = run(rows);
      expect(first.merges).toHaveLength(1);
      const replay = run(rows, first.state);
      expect(replay.state).toEqual(first.state);
      expect(replay.merges).toEqual([]);
      expect(replay.assignments).toEqual([]);
    }),
    { numRuns: 250 },
  );
});
