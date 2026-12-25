import { readFileSync, readdirSync } from 'node:fs';

import { CREDITS, SOURCE_IDS } from '@fire-watch/contracts';
import { describe, expect, it } from 'vitest';

// Coverage of the engineering register only. Release clearance is checked separately at L-10 (R5-BIZ-6).
const records: Record<
  string,
  { pinCreditText?: boolean; credits?: string[]; sources?: string[]; adapters?: string[] }
> = {
  'openstreetmap-basemap': { credits: ['osm', 'openfreemap'] },
  'openstreetmap-static-sources': { adapters: ['geodata'] },
  protomaps: { pinCreditText: true, credits: ['protomaps'] },
  noto: {},
  'nasa-firms': {
    credits: ['firms-acknowledgement', 'lance-tactical-disclaimer', 'lance-as-is'],
    sources: ['firms:viirs:snpp', 'firms:viirs:noaa20', 'firms:viirs:noaa21', 'firms:modis'],
    adapters: ['firms', 'backfill'],
  },
  'nasa-gibs': { credits: ['gibs', 'gibs-short'], adapters: ['imagery'] },
  'eumetsat-lsa-saf': {
    credits: ['eumetsat-meteosat', 'lsa-saf-short', 'lsa-saf-long'],
    sources: ['lsasaf:seviri:frp-pixel', 'lsasaf:fci:frp-pixel'],
  },
  'eumetsat-mtg-li': { adapters: ['lightning'] },
  'copernicus-sentinel': {
    credits: ['sentinel-modified', 'sentinel-unmodified'],
    sources: ['eumetsat:slstr:frp'],
  },
  effis: { credits: ['copernicus-service', 'effis'], adapters: ['effis', 'fit'] },
  gwis: { pinCreditText: true, credits: ['gwis'] },
  'ecmwf-open-data': {
    credits: [
      'ecmwf-service',
      'ecmwf-source',
      'ecmwf-licence',
      'ecmwf-liability',
      'ecmwf-modified',
    ],
    adapters: ['weather'],
  },
  'open-meteo': {},
  'copernicus-dem': {
    pinCreditText: true,
    credits: ['copernicus-dem-distribution', 'copernicus-dem-adapted', 'copernicus-dem-liability'],
  },
  terrarium: {
    pinCreditText: true,
    credits: ['terrarium-short', 'terrarium-eu-dem', 'terrarium-usgs', 'terrarium-etopo1'],
  },
  landsat: { pinCreditText: true, credits: ['landsat'], sources: ['firms:landsat'] },
  esri: { pinCreditText: true, credits: ['esri-world-imagery'] },
  geonames: { credits: ['geonames'] },
  'natural-earth': { credits: ['natural-earth'] },
  celestrak: { credits: ['celestrak'], adapters: ['celestrak'] },
  'eea-natura2000': { credits: ['eea-natura2000'] },
  'esa-worldcover': { credits: ['esa-worldcover'] },
  meteoalarm: { pinCreditText: true, credits: ['meteoalarm'], adapters: ['meteoalarm'] },
  'copernicus-ems': { credits: ['copernicus-ems'], adapters: ['cems'] },
  'eox-cloudless': { pinCreditText: true, credits: ['eox-cloudless'] },
  firesat: { sources: ['efa:firesat'], adapters: ['firesat'] },
  ororatech: { sources: ['ororatech:frp'] },
  edo: {},
  cams: {},
};
// These adapters provide infrastructure or application behaviour, not third-party data feeds.
const infrastructure = [
  'alerts',
  'backup',
  'clock',
  'crypto',
  'db',
  'fixtures',
  'http',
  'mail',
  'metrics',
  'monitoring',
  'promotion',
  'sandbox',
  'scheduler',
  'staff',
  'storage',
  'system',
  'webhooks',
];
const directory = new URL('../../../docs/licenses/', import.meta.url);
const inventory = Object.values(records);

describe('licence inventory', () => {
  it('maps every third-party credit and detection source exactly once', () => {
    // The derivation sentence is our own notice under ADR-001 A1.4.
    expect(inventory.flatMap((r) => r.credits ?? []).sort()).toEqual(
      CREDITS.map((c) => c.id)
        .filter((id) => id !== 'derivation')
        .sort(),
    );
    expect(inventory.flatMap((r) => r.sources ?? []).sort()).toEqual([...SOURCE_IDS].sort());
  });
  it('requires an explicit classification for each new adapter directory', () => {
    const folders = readdirSync(new URL('../adapters/', import.meta.url), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
    expect([...infrastructure, ...inventory.flatMap((r) => r.adapters ?? [])].sort()).toEqual(
      folders.sort(),
    );
  });
  it('indexes each record and pins the wording of its listed credit IDs', () => {
    const index = readFileSync(new URL('README.md', directory), 'utf8');
    expect(
      readdirSync(directory)
        .filter((name) => name.endsWith('.md') && name !== 'README.md')
        .sort(),
    ).toEqual(
      Object.keys(records)
        .map((name) => name + '.md')
        .sort(),
    );
    for (const [name, record] of Object.entries(records)) {
      expect(index).toContain('(./' + name + '.md)');
      const body = readFileSync(new URL(name + '.md', directory), 'utf8');
      expect(body).toMatch(/^# .+/);
      if (!record.pinCreditText) continue;
      for (const credit of CREDITS) {
        if (!record.credits?.includes(credit.id)) continue;
        const label = '- `' + credit.id + '` — ';
        expect(body).toContain(label + credit.text);
      }
    }
  });
});

describe('V2-Q4 redistribution matrix', () => {
  it('classifies each source once and keeps restricted outputs on hold', () => {
    const index = readFileSync(new URL('README.md', directory), 'utf8');
    const matrix =
      index.split('## Redistribution matrix\n')[1]?.split('### Release evidence')[0] ?? '';
    const rows = matrix
      .split('\n')
      .filter((line) => line.startsWith('| ['))
      .map((line) =>
        line
          .split('|')
          .slice(1, -1)
          .map((cell) => cell.trim()),
      );
    const names: string[] = [];
    for (const row of rows) {
      expect(row).toHaveLength(5);
      const [link, raw, derived, view, reason] = row;
      const name = link?.match(/^\[([a-z0-9-]+)\]/u)?.[1];
      if (!name) throw new Error('Invalid source row: ' + String(link));
      expect(link).toBe('[' + name + '](./' + name + '.md)');
      names.push(name);
      expect(raw, name).toBe('Hold');
      expect(['Hold', 'Review']).toContain(derived);
      expect(['Hold', 'Review', 'Display']).toContain(view);
      expect(reason).toBeTruthy();
      if (['copernicus-ems', 'effis'].includes(name))
        expect([derived, view], name).toEqual(['Hold', 'Display']);
      if (['celestrak', 'firesat', 'open-meteo', 'cams'].includes(name))
        expect([derived, view], name).toEqual(['Hold', 'Hold']);
    }
    expect(names.sort()).toEqual(Object.keys(records).sort());
  });

  it.each([
    ['V2-FEATURES.md', ['V2-G1']],
    ['V3-FEATURES.md', ['V3-D1', 'V3-D3', 'V3-D4']],
    ['V3-WORKPLAN.md', ['V3-D1', 'V3-D3', 'V3-D4']],
  ] as const)('links each external surface to the gate in %s', (file, ids) => {
    const lines = readFileSync(new URL('../' + file, directory), 'utf8').split('\n');
    for (const id of ids) {
      const row = lines.find((line) => line.startsWith('| ' + id + ' |'));
      expect(row, id).toContain('(licenses/README.md#redistribution-matrix)');
      if (file === 'V3-WORKPLAN.md') expect(row, id).toContain('| blocked |');
    }
  });
});
