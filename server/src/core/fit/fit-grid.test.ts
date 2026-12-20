import { describe, expect, it } from 'vitest';

import { CLUSTERING_PARAMS } from '../clustering/clustering-params.js';
import { replaySeason } from './fit-clustering.js';
import { buildSeasonFrame } from './season-frame.js';
import { FIT_GRID, cellConfig, cellParams, geoParams, gridCells, sliceShape } from './fit-grid.js';
import { FIT_PARAMS } from './fit-params.js';

describe('fit grid (review 30 E-4)', () => {
  const cells = gridCells();

  const base = CLUSTERING_PARAMS.values;
  it('runs 105 unique configurations per fit season with the baseline MODIS footprint', () => {
    expect(FIT_GRID.version).toBe('clustering_fit_grid_v2');
    expect(FIT_GRID.values.epsViirsKm).toEqual([0.75, 0.875, 1, 1.125, 1.25, 1.375, 1.5]);
    expect(FIT_GRID.values.tLinkHours).toEqual([24, 36, 48, 60, 72]);
    expect(FIT_GRID.values.activeWindowHours).toEqual([48, 72, 96]);
    expect(sliceShape()).toEqual([7, 5, 3]);
    expect(cells).toHaveLength(105);
    expect(cells.length * FIT_PARAMS.values.splits.fit.length).toBe(420);
    expect(new Set(cells.map((c) => c.id)).size).toBe(105);
    const configs = cells.map((c) => cellConfig(cellParams(c, base)));
    expect(new Set(configs.map((c) => c.digest)).size).toBe(105);
    for (const config of configs)
      expect(config.values.epsBySource['firms:modis']).toEqual(base.epsBySource['firms:modis']);
  });

  it('binds the indices and id to independent swept values', () => {
    expect(cells[0]).toMatchObject({ id: 'modis_footprint/v0.75/t24/w48', index: [0, 0, 0] });
    const cell = cells.find((c) => c.id === 'modis_footprint/v1.375/t72/w48');
    if (!cell) throw new Error('missing cell');
    expect(cell.index).toEqual([5, 4, 0]);
    const p = cellParams(cell, base);
    for (const source of [
      'firms:viirs:snpp',
      'firms:viirs:noaa20',
      'firms:viirs:noaa21',
    ] as const) {
      expect(p.epsBySource[source]).toEqual({ kind: 'fixed', km: 1.375 });
    }
    expect(p.tLinkHours).toBe(72);
    expect(p.activeWindowHours).toBe(48);
    expect(p.epsBySource['lsasaf:seviri:frp-pixel']).toEqual(
      base.epsBySource['lsasaf:seviri:frp-pixel'],
    );
    expect(() =>
      cellParams(cell, {
        ...base,
        epsBySource: { ...base.epsBySource, 'firms:modis': { kind: 'fixed', km: 3 } },
      }),
    ).toThrow(/footprint/u);
  });

  it('evicts a 54-hour gap at 48 hours but links it at 72 hours with the same T_LINK', () => {
    const detections = ['2021-07-01T00:00:00Z', '2021-07-03T06:00:00Z'].map((acqTsIso, i) => ({
      detectionUid: String(i).padStart(64, '0'),
      acqTsIso,
      source: 'firms:viirs:snpp' as const,
      latCanonical: '42.70000',
      lonCanonical: '23.00000',
      scanKm: null,
      trackKm: null,
    }));
    const frame = buildSeasonFrame(2021, detections, [], FIT_PARAMS.values, base);
    const counts = cells
      .filter((c) => c.epsViirsKm === 1 && c.tLinkHours === 72)
      .map((c) => replaySeason(frame, cellConfig(cellParams(c, base)), 60).eventCount);
    expect(counts).toEqual([2, 1, 1]);
  });

  it('sweeps ε_geo on the GEO sources only', () => {
    const p = geoParams(8, base);
    expect(p.epsBySource['lsasaf:fci:frp-pixel']).toEqual({ kind: 'fixed', km: 8 });
    expect(p.epsBySource['lsasaf:seviri:frp-pixel']).toEqual({ kind: 'fixed', km: 8 });
    expect(p.epsBySource['firms:viirs:snpp']).toEqual(base.epsBySource['firms:viirs:snpp']);
  });
});
