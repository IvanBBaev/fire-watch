import { describe, expect, it } from 'vitest';

import { parseDetectionsGeoJson } from '../map/geojson.js';
import { parseDetectionDetail } from '../ui/event/detection-detail.js';
import { isEventDetections } from './event-detections.js';
import { parseExportDetections } from './export/records.js';
import { activeBasemap } from './basemap.js';
import {
  DEFAULT_CONFIG,
  LIVE_DETECTIONS_URL_TEMPLATE,
  readLocalTiles,
  withDataSource,
  withLocalTiles,
} from './config.js';

/**
 * A body exactly as `GET /api/v1/events/:publicId/detections` writes it (server
 * `event-detections-route.ts`): a 64-hex uid, `confidence`, and a member without FRP or
 * footprint, which the route omits rather than sending `null`.
 */
const ROUTE_BODY = {
  type: 'FeatureCollection',
  schema_version: 1,
  event_id: 'fw-2026-b2n5c',
  merged_into: null,
  generated_at: '2026-08-05T12:00:00Z',
  truncated: false,
  features: [
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [27.51634, 41.97712] },
      properties: {
        uid: '0'.repeat(63) + '1',
        observed_at: '2026-08-05T03:01:00Z',
        source_id: 'firms:viirs:noaa21',
        confidence: 'nominal',
      },
    },
    {
      type: 'Feature',
      geometry: { type: 'Point', coordinates: [27.5171, 41.9779] },
      properties: {
        uid: '0'.repeat(63) + '2',
        observed_at: '2026-08-05T03:02:00Z',
        source_id: 'firms:viirs:noaa21',
        confidence: 'high',
        scan_km: 0.42,
        track_km: 0.41,
        frp_mw: 9.8,
      },
    },
  ],
  attribution: [],
};

describe('withDataSource', () => {
  it('leaves the fixture config untouched', () => {
    expect(withDataSource(DEFAULT_CONFIG, 'fixtures')).toBe(DEFAULT_CONFIG);
  });

  it('says which source it reads from (FD-5)', () => {
    expect(DEFAULT_CONFIG.dataSource).toBe('fixtures');
    expect(withDataSource(DEFAULT_CONFIG, 'live').dataSource).toBe('live');
  });

  it('points live mode at the API snapshot and the per-event detections route', () => {
    const live = withDataSource(DEFAULT_CONFIG, 'live');
    expect(live.snapshotUrl).toBe('/snapshot.json');
    expect(live.detectionsUrlTemplate).toBe(LIVE_DETECTIONS_URL_TEMPLATE);
    expect(LIVE_DETECTIONS_URL_TEMPLATE.replace('{id}', 'fw-2026-b2n5c')).toBe(
      '/api/v1/events/fw-2026-b2n5c/detections',
    );
  });

  it('points the playback history at the API route in live mode (V2-A1)', () => {
    expect(DEFAULT_CONFIG.historyUrlTemplate).toBe('/fixtures/history/{range}.json');
    expect(withDataSource(DEFAULT_CONFIG, 'live').historyUrlTemplate).toBe(
      '/api/v1/history?range={range}',
    );
  });

  // V3-P3
  it('points the outline series at a committed fixture, and at the API route in live mode', () => {
    expect(DEFAULT_CONFIG.outlineSeriesUrlTemplate).toBe('/fixtures/outline-series/{id}.json');
    expect(withDataSource(DEFAULT_CONFIG, 'live').outlineSeriesUrlTemplate).toBe(
      '/api/v1/events/{id}/outline-series',
    );
  });
});

describe('local tiles (TASKS G3)', () => {
  const origin = 'http://localhost:5173';

  it('leaves the config untouched without the env value, so the default basemap stays', () => {
    expect(readLocalTiles(undefined, origin)).toBeNull();
    expect(readLocalTiles('', origin)).toBeNull();
    expect(withLocalTiles(DEFAULT_CONFIG, null)).toBe(DEFAULT_CONFIG);
    expect(activeBasemap(DEFAULT_CONFIG.basemapStyleUrl, DEFAULT_CONFIG.outdoorBasemap).kind).toBe(
      'external',
    );
  });

  it('draws the outdoor style from the dev server when the prefix is set on loopback', () => {
    const local = readLocalTiles('/__local-tiles', origin);
    expect(local).toEqual({
      tilesUrl: 'http://localhost:5173/__local-tiles/tiles/{z}/{x}/{y}.mvt',
      glyphsUrl: 'http://localhost:5173/__local-tiles/fonts/{fontstack}/{range}.pbf',
      demTilesUrl: null,
      demBounds: null,
      maxzoom: 14,
    });
    const config = withLocalTiles(DEFAULT_CONFIG, local);
    expect(activeBasemap(config.basemapStyleUrl, config.outdoorBasemap).kind).toBe('outdoor');
    expect(readLocalTiles('/__local-tiles', 'http://127.0.0.1:4173')?.tilesUrl).toMatch(
      /^http:\/\/127\.0\.0\.1:4173\//,
    );
  });

  it('never points a non-loopback page, or a value that is not a plain path, at local tiles', () => {
    expect(readLocalTiles('/__local-tiles', 'https://firewatch.example')).toBeNull();
    expect(readLocalTiles('/__local-tiles', 'http://192.168.1.5:5173')).toBeNull();
    expect(readLocalTiles('https://evil.example/x', origin)).toBeNull();
    expect(readLocalTiles('/a/../b', origin)).toBeNull();
    expect(readLocalTiles('/__local-tiles', 'https://firewatch.example', '1')).toBeNull();
  });

  it('adds the local DEM only when the dev server says it serves one, and the terrain credit follows', () => {
    expect(readLocalTiles('/__local-tiles', origin)?.demTilesUrl).toBeNull();
    expect(readLocalTiles('/__local-tiles', origin, 'yes')?.demTilesUrl).toBeNull();
    const local = readLocalTiles('/__local-tiles', origin, '1');
    expect(local?.demTilesUrl).toBe(
      'http://localhost:5173/__local-tiles/dem/terrarium/{z}/{x}/{y}.png',
    );
    const config = withLocalTiles(DEFAULT_CONFIG, local);
    expect(activeBasemap(config.basemapStyleUrl, config.outdoorBasemap)).toMatchObject({
      kind: 'outdoor',
      terrain: true,
    });
  });

  it("passes the served mirror's extent through as demBounds, and nothing it cannot parse", () => {
    const bounded = readLocalTiles('/__local-tiles', origin, '1', '-25,34,45,72');
    expect(bounded?.demBounds).toEqual([-25, 34, 45, 72]);
    const config = withLocalTiles(DEFAULT_CONFIG, bounded);
    expect(activeBasemap(config.basemapStyleUrl, config.outdoorBasemap)).toMatchObject({
      kind: 'outdoor',
      inputs: { demBounds: [-25, 34, 45, 72] },
    });
    expect(readLocalTiles('/__local-tiles', origin, '1')?.demBounds).toBeNull();
    expect(
      readLocalTiles('/__local-tiles', origin, undefined, '-25,34,45,72')?.demBounds,
    ).toBeNull();
    for (const raw of ['', '1,2,3', '1,2,3,4,5', 'a,34,45,72', '-25,,45,72', 'Infinity,34,45,72']) {
      expect(readLocalTiles('/__local-tiles', origin, '1', raw)?.demBounds, raw).toBeNull();
    }
  });
});

describe('the live detections route body', () => {
  it('accepts a matching collection and rejects unrelated or merged copies', () => {
    const id = ROUTE_BODY.event_id;
    expect(isEventDetections(ROUTE_BODY, id)).toBe(true);
    for (const override of [
      { event_id: undefined },
      { event_id: 'fw-2026-q7f3d' },
      { merged_into: 'fw-2026-q7f3d' },
      { type: 'Feature' },
      { schema_version: 2 },
      { features: null },
    ]) {
      expect(isEventDetections({ ...ROUTE_BODY, ...override }, id)).toBe(false);
    }
  });

  it.each([
    { uid: ' ' },
    { source_id: '' },
    { observed_at: 'unknown' },
    { observed_at: '2026-02-30T00:00:00Z' },
    { observed_at: '2026-08-05T03:01:00' },
    { observed_at: '2026-08-05' },
  ])('skips invalid detection properties %o consistently', (override) => {
    const first = ROUTE_BODY.features[0]!;
    const copy = {
      features: [
        { ...first, properties: { ...first.properties, ...override } },
        ROUTE_BODY.features[1],
      ],
    };
    for (const rows of [
      parseDetectionsGeoJson(copy),
      parseDetectionDetail(copy),
      parseExportDetections(copy),
    ]) {
      expect(rows.map((row) => row.uid)).toEqual([ROUTE_BODY.features[1]!.properties.uid]);
    }
  });

  it.each([
    [181, 42],
    [25, -91],
  ])('does not draw or export an invalid pixel centre %s, %s', (lon, lat) => {
    const feature = ROUTE_BODY.features[1]!;
    const copy = {
      features: [{ ...feature, geometry: { type: 'Point', coordinates: [lon, lat] } }],
    };
    expect(parseDetectionsGeoJson(copy)).toEqual([]);
    expect(parseExportDetections(copy)).toEqual([]);
    expect(parseDetectionDetail(copy)).toMatchObject([{ position: null, frpMw: 9.8 }]);
  });

  it('keeps a valid zero power and discards nonpositive footprint lengths', () => {
    const first = ROUTE_BODY.features[0]!;
    const copy = {
      features: [
        {
          ...first,
          properties: {
            ...first.properties,
            frp_mw: 0,
            scan_km: -2,
            track_km: 0,
            observed_at: '2024-02-29T01:00:00+02:00',
          },
        },
      ],
    };
    expect(parseDetectionsGeoJson(copy)).toMatchObject([{ scanKm: null, trackKm: null }]);
    expect(parseExportDetections(copy)).toMatchObject([
      { frpMw: 0, observedAt: '2024-02-28T23:00:00Z', scanKm: null, trackKm: null },
    ]);
    expect(parseDetectionDetail(copy)).toMatchObject([{ frpMw: 0 }]);
  });

  it('parses into map detections, every member kept', () => {
    const detections = parseDetectionsGeoJson(ROUTE_BODY);
    expect(detections).toHaveLength(2);
    expect(detections[0]).toMatchObject({
      uid: '0'.repeat(63) + '1',
      sourceId: 'firms:viirs:noaa21',
    });
  });

  it('parses into detail rows, with FRP only where the route sent it', () => {
    const rows = parseDetectionDetail(ROUTE_BODY);
    expect(rows.map((row) => row.frpMw)).toEqual([null, 9.8]);
  });
});
