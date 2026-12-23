import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import { createOblastIndex, isRegionsAsset, type RegionsAsset } from './oblast-index.js';
import { oblastIso, oblastName, oblastsByName, parseOblast } from './oblasts.js';

describe('oblast names', () => {
  it('names all 28 in both languages', () => {
    expect(oblastsByName('bg')).toHaveLength(28);
    expect(oblastsByName('en')).toHaveLength(28);
    expect(oblastName(22, 'bg')).toBe('София (столица)');
    expect(oblastName(23, 'en')).toBe('Sofia Province');
    expect(oblastIso(4)).toBe('BG-04');
    expect(() => oblastName(29, 'en')).toThrow(RangeError);
  });

  it('sorts the picker by name in the reader language', () => {
    expect(oblastsByName('bg')[0]?.name).toBe('Благоевград');
    expect(oblastsByName('en').at(-1)?.name).toBe('Yambol');
  });

  it('parses only 1..28', () => {
    expect(parseOblast('1')).toBe(1);
    expect(parseOblast('28')).toBe(28);
    for (const raw of ['0', '29', '1.5', '-1', 'BG-01', '', null]) {
      expect(parseOblast(raw), String(raw)).toBeNull();
    }
  });
});

describe('isRegionsAsset', () => {
  const ring = [23000, 42000, 1000, 0, 0, 1000, -1000, -1000];
  const regions = Array.from({ length: 28 }, (_, i) => [oblastIso(i + 1), [ring]]);
  const valid = { v: 1, scale: 1000, source: 'test', regions };

  it('requires all 28 areas exactly once, in any order', () => {
    expect(isRegionsAsset({ ...valid, regions: [...regions].reverse() })).toBe(true);
    for (const replacement of [null, ['BG-29', [ring]], ['BG-02', [ring]], ['BG-01', []]]) {
      expect(isRegionsAsset({ ...valid, regions: [replacement, ...regions.slice(1)] })).toBe(false);
    }
    expect(isRegionsAsset({ ...valid, regions: regions.slice(1) })).toBe(false);
    expect(isRegionsAsset({ ...valid, source: ' ' })).toBe(false);
  });

  it.each([0, -1, 0.1, Infinity, NaN])('rejects scale %s', (scale) => {
    expect(isRegionsAsset({ ...valid, scale })).toBe(false);
  });

  it('checks outer rings and holes before indexing any area', () => {
    for (const bad of [
      null,
      [],
      ring.slice(1),
      [...ring, 0, 1],
      [1, 1, 1, 1, 1, 1, -2, -2],
      [179000, 42000, 2000, 0, 0, 1000, -2000, -1000],
      [1, 2, '1', 2, 1, 1, -2, -3],
    ]) {
      for (const rings of [[bad], [ring, bad]]) {
        expect(
          isRegionsAsset({ ...valid, regions: [...regions.slice(0, 27), ['BG-28', rings]] }),
        ).toBe(false);
      }
    }
  });
});

describe('createOblastIndex', () => {
  // Two unit squares, BG-01 at lon 0..1 and BG-02 at lon 1..2, lat 42..43 (delta-coded).
  const square = (x: number): number[] => [x * 1000, 42000, 1000, 0, 0, 1000, -1000, 0, 0, -1000];
  const asset: RegionsAsset = {
    v: 1,
    source: 'test',
    scale: 1000,
    regions: [
      ['BG-01', [square(0)]],
      ['BG-02', [square(1)]],
    ],
  };

  it('uses the first ISO code on a distance tie, including an exact shared vertex', () => {
    const index = createOblastIndex({ ...asset, regions: [...asset.regions].reverse() });
    expect(index.regionAt(1, 43.009)).toBe(1);
    expect(createOblastIndex(asset, 0).regionAt(1, 43)).toBe(1);
    expect(index.regionAt(1, 42.5)).toBe(2);
  });

  it('assigns interior points and the boundary sliver, and nothing far outside', () => {
    const index = createOblastIndex(asset);
    expect(index.numbers).toStrictEqual([1, 2]);
    expect(index.regionAt(0.5, 42.5)).toBe(1);
    expect(index.regionAt(1.5, 42.5)).toBe(2);
    expect(index.regionAt(0.5, 43.009)).toBe(1);
    expect(index.regionAt(0.5, 45)).toBeNull();
  });
});

describe('the shipped oblast asset', () => {
  const asset: unknown = JSON.parse(
    readFileSync(new URL('../../assets/geodata/oblasts.json', import.meta.url), 'utf8'),
  );

  it('carries all 28 oblasts and places the capitals correctly', () => {
    expect(isRegionsAsset(asset)).toBe(true);
    const index = createOblastIndex(asset as RegionsAsset);
    expect(index.numbers).toStrictEqual(Array.from({ length: 28 }, (_, i) => i + 1));
    expect(index.regionAt(23.32, 42.69)).toBe(22); // Sofia
    expect(index.regionAt(24.75, 42.15)).toBe(16); // Plovdiv
    expect(index.regionAt(27.91, 43.21)).toBe(3); // Varna
    expect(index.regionAt(26.57, 42.17)).toBe(28); // Elhovo, Yambol oblast
    // Shared coastline vertex, filed as BG-02 by the geodata transform.
    expect(index.regionAt(27.884, 42.848)).toBe(2);
    expect(index.regionAt(10, 50)).toBeNull();
  });
});
