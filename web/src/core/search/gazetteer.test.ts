import { readFileSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import type { GazetteerAsset } from './gazetteer.js';
import { createGazetteer, isGazetteerAsset } from './gazetteer.js';
import { zoomForPlace } from './search-view.js';

const ASSET: GazetteerAsset = {
  v: 1,
  source: 'test',
  scale: 1000,
  places: [
    ['София', 42698, 23324, 22, 0],
    ['Елхово', 42173, 26567, 28, 2],
    ['Софийско село', 42000, 23000, 23, 4],
    ['Долна баня', 42300, 23800, 23, 3],
    ['Алексеево', 42300, 3500, 4, 4, 'Samuilovo'],
  ],
};

describe('isGazetteerAsset', () => {
  it('accepts a missing oblast and an optional alias', () => {
    expect(
      isGazetteerAsset({ ...ASSET, places: [...ASSET.places, ['Place', 42000, 23000, 0, 4]] }),
    ).toBe(true);
  });

  it.each([0, -1, 0.5, NaN, Infinity])('rejects invalid coordinate scale %s', (scale) => {
    expect(isGazetteerAsset({ ...ASSET, scale })).toBe(false);
  });

  it('rejects missing provenance and empty data', () => {
    expect(isGazetteerAsset({ ...ASSET, source: null })).toBe(false);
    expect(isGazetteerAsset({ ...ASSET, places: [] })).toBe(false);
  });

  it.each([
    ['missing row', null],
    ['missing rank', ['Place', 42000, 23000, 16]],
    ['blank name', [' ', 42000, 23000, 16, 1]],
    ['invalid alias', ['Place', 42000, 23000, 16, 1, null]],
    ['out-of-range latitude', ['Place', 90001, 23000, 16, 1]],
    ['out-of-range longitude', ['Place', 42000, -180001, 16, 1]],
    ['non-integer coordinate', ['Place', 42000, 23.25, 16, 1]],
    ['unknown oblast', ['Place', 42000, 23000, 29, 1]],
    ['fractional oblast', ['Place', 42000, 23000, 1.5, 1]],
    ['invalid rank', ['Place', 42000, 23000, 16, 5]],
  ])('rejects the whole copy on a later %s', (_label, row) => {
    expect(isGazetteerAsset({ ...ASSET, places: [...ASSET.places, row] })).toBe(false);
  });
});

describe('createGazetteer', () => {
  const gazetteer = createGazetteer(ASSET);

  it('finds a place by Cyrillic, Streamlined or older Latin spelling', () => {
    for (const q of ['София', 'софия', 'Sofia', 'Sofiya', 'sof']) {
      expect(gazetteer.search(q)[0]?.name, q).toBe('София');
    }
    expect(gazetteer.search('Elkhovo')[0]?.name).toBe('Елхово');
    expect(gazetteer.search('Elhovo')[0]?.name).toBe('Елхово');
  });

  it('searches the GeoNames Latin alias the build kept', () => {
    const [hit] = gazetteer.search('Samuilovo');
    expect(hit?.name).toBe('Алексеево');
    expect(hit?.latin).toBe('Samuilovo');
  });

  it('ranks exact before prefix before word-start before substring', () => {
    expect(gazetteer.search('sofi').map((p) => p.name)).toStrictEqual(['София', 'Софийско село']);
    expect(gazetteer.search('banya')[0]?.name).toBe('Долна баня');
    expect(gazetteer.search('ban').map((p) => p.name)).toStrictEqual(['Долна баня']);
  });

  it('decodes coordinates and the oblast, and ignores one-letter queries', () => {
    const [sofia] = gazetteer.search('София');
    expect(sofia).toMatchObject({ lat: 42.698, lon: 23.324, oblast: 22, rank: 0, latin: 'Sofia' });
    expect(gazetteer.search('с')).toStrictEqual([]);
  });

  it('zooms closer for smaller places', () => {
    const [sofia] = gazetteer.search('София');
    const [village] = gazetteer.search('Алексеево');
    expect(zoomForPlace(sofia!)).toBeLessThan(zoomForPlace(village!));
  });
});

describe('the shipped gazetteer asset', () => {
  const asset: unknown = JSON.parse(
    readFileSync(new URL('../../assets/geodata/settlements.json', import.meta.url), 'utf8'),
  );

  it('counts typed letters before transliteration expands them', () => {
    const gazetteer = createGazetteer(asset as GazetteerAsset);
    for (const query of ['Щ', ' ж ', 'Ч-', 'Ш\u0301', 'Ц', 'Ю', 'Я']) {
      expect(gazetteer.search(query), query).toEqual([]);
    }
    expect(gazetteer.search('Щи').map((place) => place.name)).toContain('Щипско');
  });

  it('keeps every exact match for Izgrev without widening prefix or explicit limits', () => {
    const gazetteer = createGazetteer(asset as GazetteerAsset);
    const expected = gazetteer.places.filter((place) => place.latin === 'Izgrev');
    expect(expected.length).toBeGreaterThan(8);
    for (const query of ['Изгрев', 'Izgrev']) {
      expect(gazetteer.search(query)).toEqual(expected);
      expect(gazetteer.search(query, 3)).toEqual(expected.slice(0, 3));
    }
    expect(gazetteer.search('Izgr')).toHaveLength(8);
  });

  it('matches pasted settlement names with decomposed accents in either alphabet', () => {
    const gazetteer = createGazetteer(asset as GazetteerAsset);
    for (const name of ['Козлодуй', 'Veliko Tŭrnovo', 'Първомай']) {
      const expected = gazetteer.search(name);
      expect(expected.length).toBeGreaterThan(0);
      expect(gazetteer.search(name.normalize('NFD')), name).toEqual(expected);
    }
  });

  it('is well-formed and finds the places a reader would type', () => {
    expect(isGazetteerAsset(asset)).toBe(true);
    const gazetteer = createGazetteer(asset as GazetteerAsset);
    expect(gazetteer.size).toBeGreaterThan(5000);
    expect(gazetteer.search('Sofia')[0]).toMatchObject({ name: 'София', oblast: 22 });
    expect(gazetteer.search('Пловдив')[0]?.oblast).toBe(16);
    expect(gazetteer.search('Veliko Tarnovo')[0]?.name).toBe('Велико Търново');
    expect(gazetteer.search('Elkhovo')[0]?.name).toBe('Елхово');
  });
});
