/**
 * F15, the pure half: the swath document's validation and the reader-clock re-decision of
 * "recent" and "next", against the committed fixture (real SGP4 output for one moment).
 */

import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { parseColor } from './color/color.js';
import {
  PASS_NEXT_COLOR,
  PASS_RECENT_COLOR,
  SWATH_RECENT_MS,
  kindAt,
  parsePassSwaths,
  platformShortName,
  swathsForDisplay,
  type PassSwathsDoc,
} from './pass-swaths.js';

const RAW: unknown = JSON.parse(
  readFileSync(new URL('../../public/fixtures/passes/swaths.json', import.meta.url), 'utf8'),
);
const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const hhmm = (iso: string): string => iso.slice(11, 16);

function fixture(): PassSwathsDoc {
  const doc = parsePassSwaths(RAW);
  if (doc === null) throw new Error('the committed swath fixture no longer parses');
  return doc;
}

const clone = (): Record<string, unknown> =>
  JSON.parse(JSON.stringify(RAW)) as Record<string, unknown>;

describe('parsePassSwaths', () => {
  it('accepts the committed fixture, a prediction from CelesTrak elements', () => {
    const doc = fixture();
    expect(doc.predicted).toBe(true);
    expect(doc.elements_provider).toBe('celestrak');
    expect(doc.features.length).toBeGreaterThan(0);
    expect(new Set(doc.features.map((f) => f.properties.part))).toEqual(
      new Set(['swath', 'track', 'label']),
    );
  });

  it.each([
    ['a body that is not a prediction', (d: Record<string, unknown>) => (d['predicted'] = false)],
    ['another schema version', (d: Record<string, unknown>) => (d['schema_version'] = 2)],
    ['another elements provider', (d: Record<string, unknown>) => (d['elements_provider'] = 'x')],
    ['a window without an end', (d: Record<string, unknown>) => (d['window'] = { from: 'x' })],
    [
      'an unknown platform',
      (d: Record<string, unknown>) => {
        (d['features'] as { properties: { platform: string } }[])[0]!.properties.platform = 'goes';
      },
    ],
    [
      'a swath that is not a polygon',
      (d: Record<string, unknown>) => {
        const features = d['features'] as { properties: { part: string }; geometry: unknown }[];
        const swath = features.find((f) => f.properties.part === 'swath')!;
        swath.geometry = { type: 'Point', coordinates: [25, 42] };
      },
    ],
  ])('refuses %s', (_, spoil) => {
    const body = clone();
    spoil(body);
    expect(parsePassSwaths(body)).toBeNull();
  });

  it.each([
    ['before', '2026-07-01T10:59:59Z'],
    ['after', '2026-07-01T11:10:01Z'],
  ])('refuses a midpoint %s the pass interval', (_, mid) => {
    const body = clone();
    const features = body['features'] as { properties: Record<string, unknown> }[];
    Object.assign(features[0]!.properties, {
      start: '2026-07-01T11:00:00Z',
      mid,
      end: '2026-07-01T11:10:00Z',
    });
    expect(parsePassSwaths(body)).toBeNull();
  });

  it('compares pass instants across offsets and accepts coincident samples', () => {
    const body = clone();
    const features = body['features'] as { properties: Record<string, unknown> }[];
    Object.assign(features[0]!.properties, {
      start: '2026-07-01T13:00:00+02:00',
      mid: '2026-07-01T11:00:00Z',
      end: '2026-07-01T10:00:00-01:00',
    });
    expect(parsePassSwaths(body)).not.toBeNull();
  });

  it.each([
    [
      'swath',
      'Polygon',
      [
        [
          [0, 0],
          [1, 0],
          [1, 1],
          [0, 1],
        ],
      ],
    ],
    [
      'swath',
      'Polygon',
      [
        [
          [0, 0],
          [181, 0],
          [1, 1],
          [0, 0],
        ],
      ],
    ],
    [
      'track',
      'LineString',
      [
        [0, 0],
        [10, -91],
      ],
    ],
    ['label', 'Point', [-181, 45]],
  ])('refuses malformed %s geometry (%j, %j)', (part, type, coordinates) => {
    const body = clone();
    const features = body['features'] as { properties: { part: string }; geometry: unknown }[];
    features.find((feature) => feature.properties.part === part)!.geometry = { type, coordinates };
    expect(parsePassSwaths(body)).toBeNull();
  });

  it('allows positions on the longitude and latitude boundaries', () => {
    const body = clone();
    const features = body['features'] as { properties: { part: string }; geometry: unknown }[];
    features.find((feature) => feature.properties.part === 'track')!.geometry = {
      type: 'LineString',
      coordinates: [
        [-180, -90],
        [180, 90],
      ],
    };
    expect(parsePassSwaths(body)).not.toBeNull();
  });

  it('refuses what is not a feature collection at all', () => {
    expect(parsePassSwaths(null)).toBeNull();
    expect(parsePassSwaths([])).toBeNull();
    expect(parsePassSwaths({ type: 'Feature' })).toBeNull();
  });
});

describe('kindAt', () => {
  const now = Date.parse('2026-09-30T12:00:00Z');
  it('is next while the mid-time is ahead (or now), recent for six hours, then nothing', () => {
    expect(kindAt('2026-09-30T12:00:00Z', now)).toBe('next');
    expect(kindAt('2026-09-30T18:00:00Z', now)).toBe('next');
    expect(kindAt('2026-09-30T11:59:00Z', now)).toBe('recent');
    expect(kindAt(new Date(now - SWATH_RECENT_MS).toISOString(), now)).toBe('recent');
    expect(kindAt(new Date(now - SWATH_RECENT_MS - MINUTE_MS).toISOString(), now)).toBeNull();
  });
});

describe('swathsForDisplay', () => {
  it('at the moment it was computed for, agrees with the server’s own tags', () => {
    const doc = fixture();
    const display = swathsForDisplay(doc, Date.parse(doc.computed_for), hhmm);
    expect(display.ended).toBe(false);
    expect(display.collection.features.map((f) => f.properties.kind)).toEqual(
      doc.features.map((f) => f.properties.kind),
    );
    expect(display.passes).toHaveLength(
      doc.features.filter((f) => f.properties.part === 'swath').length,
    );
    const label = display.collection.features[0]!.properties;
    expect(label.label).toBe(`${platformShortName(label.platform)} ${hhmm(label.mid)}`);
  });

  it('re-tags a pass that has flown as recent, never as next, on a later clock', () => {
    const doc = fixture();
    const later = Date.parse(doc.computed_for) + 8 * HOUR_MS;
    const display = swathsForDisplay(doc, later, hhmm);
    for (const pass of display.passes) {
      expect(pass.kind).toBe(Date.parse(pass.mid) >= later ? 'next' : 'recent');
      expect(later - Date.parse(pass.mid)).toBeLessThanOrEqual(SWATH_RECENT_MS);
    }
    // Server "recent" passes more than six hours back are gone altogether.
    const serverRecent = doc.features.filter(
      (f) => f.properties.part === 'swath' && f.properties.kind === 'recent',
    );
    expect(display.passes.length).toBeLessThan(
      doc.features.filter((f) => f.properties.part === 'swath').length,
    );
    expect(serverRecent.length).toBeGreaterThan(0);
  });

  it('draws nothing ahead, and says the window is over, once it is', () => {
    const doc = fixture();
    const after = Date.parse(doc.window.to) + 30 * MINUTE_MS;
    const display = swathsForDisplay(doc, after, hhmm);
    expect(display.ended).toBe(true);
    expect(display.passes.filter((pass) => pass.kind === 'next')).toEqual([]);
    // A day on, nothing at all: yesterday's sky is not drawn.
    const nextDay = swathsForDisplay(doc, after + 24 * HOUR_MS, hhmm);
    expect(nextDay.collection.features).toEqual([]);
  });
});

describe('the swath colours', () => {
  it('are opaque six-digit hex (the legend appends an alpha byte) and distinct', () => {
    for (const color of [PASS_NEXT_COLOR, PASS_RECENT_COLOR]) {
      expect(color).toMatch(/^#[0-9a-f]{6}$/u);
      expect(parseColor(color).a).toBe(1);
    }
    expect(PASS_NEXT_COLOR).not.toBe(PASS_RECENT_COLOR);
  });
});

const makeDoc = (computed_for: string, from: string, to: string) => ({
  type: 'FeatureCollection',
  schema_version: 1,
  predicted: true,
  elements_provider: 'celestrak',
  platforms: [],
  features: [],
  computed_for,
  window: { from, to },
});

describe('parsePassSwaths computed_for window', () => {
  it('accepts a leap-day window start given with an equivalent offset', () => {
    const doc = makeDoc(
      '2028-02-29T02:00:00+02:00',
      '2028-02-29T00:00:00Z',
      '2028-03-01T00:00:00Z',
    );
    expect(parsePassSwaths(doc)).not.toBeNull();
  });

  it('rejects computed_for equal to the excluded window end', () => {
    const doc = makeDoc('2028-03-01T00:00:00Z', '2028-02-29T00:00:00Z', '2028-03-01T00:00:00Z');
    expect(parsePassSwaths(doc)).toBeNull();
  });

  it('rejects computed_for earlier than the window start', () => {
    const doc = makeDoc('2028-02-28T23:59:59Z', '2028-02-29T00:00:00Z', '2028-03-01T00:00:00Z');
    expect(parsePassSwaths(doc)).toBeNull();
  });

  it('rejects a reversed window interval', () => {
    const doc = makeDoc('2028-02-29T12:00:00Z', '2028-03-01T00:00:00Z', '2028-02-29T00:00:00Z');
    expect(parsePassSwaths(doc)).toBeNull();
  });

  it('rejects a zoneless computed_for', () => {
    const doc = makeDoc('2028-02-29T12:00:00', '2028-02-29T00:00:00Z', '2028-03-01T00:00:00Z');
    expect(parsePassSwaths(doc)).toBeNull();
  });

  it('rejects an impossible calendar day in the window start', () => {
    const doc = makeDoc('2027-03-01T12:00:00Z', '2027-02-29T00:00:00Z', '2027-03-02T00:00:00Z');
    expect(parsePassSwaths(doc)).toBeNull();
  });
});
