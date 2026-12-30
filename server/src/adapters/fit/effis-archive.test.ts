import { appendFile, mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EFFIS_PLAN } from '../../core/fit/effis-plan.js';
import { VirtualClock } from '../../core/ports/clock.js';
import { checkEffisArchive, fetchEffisArchive } from './effis-archive.js';

const clock = new VirtualClock('2026-12-01T00:00:00Z');
const body = JSON.stringify({
  type: 'FeatureCollection',
  features: [
    {
      type: 'Feature',
      properties: { id: 42, FIREDATE: '2020-05-01', AREA_HA: 50 },
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [22, 42],
            [22, 43],
            [23, 42],
            [22, 42],
          ],
        ],
      },
    },
  ],
});
const ok = () => Promise.resolve(new Response(body));

describe('DS-3 EFFIS archive', () => {
  let root: string;
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'ds3-'));
  });
  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('pins WFS axis order and all six fit filenames and verifies the bytes offline', async () => {
    expect(EFFIS_PLAN).toMatchObject({ version: 'effis_ba_v1', digest: '9bdffcb7' });
    const urls: string[] = [];
    const result = await fetchEffisArchive(
      root,
      (url) => {
        urls.push(url);
        return ok();
      },
      clock,
    );
    expect(urls).toEqual(
      [2020, 2021, 2022, 2023, 2024, 2025].map(
        (year) =>
          'https://maps.effis.emergency.copernicus.eu/effis?SERVICE=WFS&VERSION=1.1.0&REQUEST=GetFeature&TYPENAME=modis.ba.poly.' +
          String(year) +
          '&OUTPUTFORMAT=geojson&BBOX=39,20,46,31,urn:ogc:def:crs:EPSG::4326',
      ),
    );
    expect(await checkEffisArchive(root)).toEqual(result);
    await expect(fetchEffisArchive(root, ok, clock)).rejects.toThrow('Archive exists');
    await appendFile(join(root, 'effis', 'modis.ba.poly.2020.geojson'), ' ');
    await expect(checkEffisArchive(root)).rejects.toThrow('mismatch');
  });
  it('requires an actual UTC calendar instant in the offline manifest', async () => {
    const result = await fetchEffisArchive(root, ok, new VirtualClock('2024-02-29T23:59:59.125Z'));
    const manifest = join(root, 'effis', 'manifest.json');
    expect(await checkEffisArchive(root)).toEqual(result);
    for (const fetchedAt of ['2025-02-29T12:00:00Z', '2024-02-29T12:00:00', '2024-02-29']) {
      await writeFile(manifest, JSON.stringify({ ...result, fetchedAt }));
      await expect(checkEffisArchive(root)).rejects.toThrow('Invalid EFFIS fetch date');
    }
  });
  it('checks layer byte counts before decoding and still verifies equal-size edits', async () => {
    await fetchEffisArchive(root, ok, clock);
    const layer = join(root, 'effis', 'modis.ba.poly.2020.geojson');
    await writeFile(layer, '{');
    await expect(checkEffisArchive(root)).rejects.toThrow('mismatch: modis.ba.poly.2020.geojson');
    await writeFile(layer, body.replace('"id":42', '"id":43'));
    await expect(checkEffisArchive(root)).rejects.toThrow('EFFIS plan or file mismatch');
  });
  it('rejects non-file layer and manifest entries before opening them', async () => {
    await fetchEffisArchive(root, ok, clock);
    const layer = join(root, 'effis', 'modis.ba.poly.2020.geojson');
    await rm(layer);
    await mkdir(layer);
    await expect(checkEffisArchive(root)).rejects.toThrow('mismatch: modis.ba.poly.2020.geojson');
    const manifest = join(root, 'effis', 'manifest.json');
    await rm(manifest);
    await mkdir(manifest);
    await expect(checkEffisArchive(root)).rejects.toThrow('Expected a regular EFFIS manifest');
  });
  it('rejects stale manifests and extra layers a fit would consume', async () => {
    const result = await fetchEffisArchive(root, ok, clock);
    await writeFile(
      join(root, 'effis', 'manifest.json'),
      JSON.stringify({ ...result, digest: 'stale' }),
    );
    await expect(checkEffisArchive(root)).rejects.toThrow('mismatch');
    await writeFile(join(root, 'effis', 'extra.geojson'), body);
    await expect(checkEffisArchive(root)).rejects.toThrow('unexpected');
  });
  it('stops an oversized layer early, keeps nothing, and accepts one of exactly the cap', async () => {
    const limit = Buffer.byteLength(body);
    let pulls = 0;
    let cancelled = false;
    const stream = new ReadableStream<Uint8Array>(
      {
        pull(controller) {
          pulls += 1;
          controller.enqueue(new Uint8Array(limit));
        },
        cancel() {
          cancelled = true;
        },
      },
      { highWaterMark: 0 },
    );
    await expect(
      fetchEffisArchive(root, () => Promise.resolve(new Response(stream)), clock, limit),
    ).rejects.toThrow('modis.ba.poly.2020.geojson is over the');
    expect({ pulls, cancelled }).toEqual({ pulls: 2, cancelled: true });
    expect(await readdir(root)).toEqual([]);

    const { sources } = await fetchEffisArchive(root, ok, clock, limit);
    expect(sources.map((source) => source.bytes)).toEqual(Array(6).fill(limit));
  });
  it.each([
    [503, body],
    [200, '<ServiceException/>'],
    [200, '{"type":"FeatureCollection","features":[]}'],
  ] as const)('leaves no partial snapshot after a failed layer (%i)', async (status, content) => {
    let count = 0;
    await expect(
      fetchEffisArchive(
        root,
        () => (++count === 2 ? Promise.resolve(new Response(content, { status })) : ok()),
        clock,
      ),
    ).rejects.toThrow();
    expect(count).toBe(2);
    expect(await readdir(root)).toEqual([]);
  });
});
