import { createHash } from 'node:crypto';
import { mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';

import { parseEffisPerimeters } from '../../core/fit/effis-perimeters.js';
import { EFFIS_PLAN } from '../../core/fit/effis-plan.js';
import { epochMsFromIso, isoFromEpochMs, type Clock } from '../../core/ports/clock.js';
import { readBoundedBytes } from '../http/read-bounded-text.js';

/**
 * One season layer. The largest recorded, 2020, is 70,074,089 bytes (DATASETS DS-6); the
 * cap leaves over three times that and stays below V8's ~512 MiB string limit, which
 * `describeLayer` needs to parse the file.
 */
export const EFFIS_ARCHIVE_MAX_LAYER_BYTES = 256 * 1024 * 1024;

const {
  version,
  digest,
  values: { layers },
} = EFFIS_PLAN;
type Layer = (typeof layers)[number];

function describeLayer(layer: Layer, bytes: Buffer) {
  const collection: unknown = JSON.parse(bytes.toString('utf8'));
  if (
    typeof collection !== 'object' ||
    collection === null ||
    !('type' in collection) ||
    collection.type !== 'FeatureCollection' ||
    !('features' in collection) ||
    !Array.isArray(collection.features) ||
    parseEffisPerimeters(String(layer.year), collection).perimeters.length === 0
  ) {
    throw new Error('No usable EFFIS perimeters in ' + layer.fileName);
  }
  return {
    ...layer,
    bytes: bytes.length,
    features: collection.features.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  };
}

function validFetchDate(value: string): boolean {
  try {
    // Date.parse can roll an impossible day into the next month.
    return isoFromEpochMs(epochMsFromIso(value)).slice(0, 10) === value.slice(0, 10);
  } catch {
    return false;
  }
}

export async function checkEffisArchive(root: string) {
  const dir = join(root, 'effis');
  const files = (await readdir(dir)).filter((name) => name.endsWith('.geojson')).sort();
  if (
    !isDeepStrictEqual(
      files,
      layers.map((layer) => layer.fileName),
    )
  )
    throw new Error('Missing or unexpected EFFIS layer');
  const manifest: unknown = JSON.parse(await readFile(join(dir, 'manifest.json'), 'utf8'));
  if (
    typeof manifest !== 'object' ||
    manifest === null ||
    !('fetchedAt' in manifest) ||
    typeof manifest.fetchedAt !== 'string' ||
    !validFetchDate(manifest.fetchedAt)
  )
    throw new Error('Invalid EFFIS fetch date');
  const sources = [];
  for (const layer of layers)
    sources.push(describeLayer(layer, await readFile(join(dir, layer.fileName))));
  const actual = { version, digest, fetchedAt: manifest.fetchedAt, sources };
  if (!isDeepStrictEqual(manifest, actual)) throw new Error('EFFIS plan or file mismatch');
  return actual;
}

// Publish the whole archive at once. A previous non-empty snapshot cannot be replaced.
export async function fetchEffisArchive(
  root: string,
  fetchFn: (url: string) => Promise<Response>,
  clock: Clock,
  maxLayerBytes = EFFIS_ARCHIVE_MAX_LAYER_BYTES,
) {
  await mkdir(root, { recursive: true });
  if ((await readdir(root)).includes('effis'))
    throw new Error('Archive exists: use --check or a new root');
  const dir = await mkdtemp(join(root, '.effis-'));
  try {
    const sources = [];
    for (const layer of layers) {
      const response = await fetchFn(layer.url);
      if (response.status !== 200)
        throw new Error(layer.fileName + ' HTTP ' + String(response.status));
      const body = await readBoundedBytes(response, maxLayerBytes);
      if (body === null)
        throw new Error(layer.fileName + ' is over the ' + String(maxLayerBytes) + '-byte cap');
      const bytes = Buffer.from(body.buffer);
      sources.push(describeLayer(layer, bytes));
      await writeFile(join(dir, layer.fileName), bytes);
    }
    const manifest = { version, digest, fetchedAt: isoFromEpochMs(clock.now()), sources };
    await writeFile(join(dir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
    await rename(dir, join(root, 'effis'));
    return manifest;
  } catch (error) {
    await rm(dir, { recursive: true, force: true });
    throw error;
  }
}
