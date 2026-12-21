import { createHash } from 'node:crypto';
import {
  lstatSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  readSync,
  openSync,
  closeSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual, parseArgs } from 'node:util';

import { assertVersion, type ExtractTier } from './tile-plan.js';

const format = 'fire-watch/assets@1';

/** Hash ordered, unambiguous records. Do not publish local paths or cache filenames. */
export function fingerprint(root: string) {
  const digest = createHash('sha256');
  const buffer = Buffer.allocUnsafe(256 * 1024);
  let files = 0;
  let bytes = 0;
  function walk(prefix: string): void {
    const dir = join(root, prefix);
    if (!lstatSync(dir).isDirectory()) throw new Error('Expected an asset directory');
    for (const name of readdirSync(dir).sort()) {
      const key = prefix + name;
      const path = join(root, key);
      const stat = lstatSync(path);
      if (stat.isDirectory()) {
        walk(key + '/');
        continue;
      }
      if (!stat.isFile()) throw new Error('Asset trees must contain only regular files');
      const hash = createHash('sha256');
      const fd = openSync(path, 'r');
      let size = 0;
      try {
        for (;;) {
          const n = readSync(fd, buffer, 0, buffer.length, null);
          if (!n) break;
          hash.update(buffer.subarray(0, n));
          size += n;
        }
      } finally {
        closeSync(fd);
      }
      if (size !== stat.size) throw new Error('Asset changed during hashing');
      digest.update(JSON.stringify([key, size, hash.digest('hex')]) + '\n');
      bytes += size;
      files++;
    }
  }
  walk('');
  if (!files) throw new Error('Empty asset tree');
  return { files, bytes, sha256: digest.digest('hex') };
}

function required(value: string | undefined, flag: string): string {
  if (!value) throw new Error('Missing --' + flag);
  return value;
}

function check(section: string, actual: unknown, expected: unknown): void {
  if (!isDeepStrictEqual(actual, expected)) throw new Error('Asset mismatch: ' + section);
}

export async function assets(
  args: string[],
  loadTiers: (path: string | undefined) => readonly ExtractTier[],
  explode: (args: string[]) => Promise<number>,
): Promise<number> {
  const { values } = parseArgs({
    args,
    options: {
      mode: { type: 'string' },
      work: { type: 'string' },
      version: { type: 'string' },
      tiers: { type: 'string' },
      manifest: { type: 'string' },
      dem: { type: 'string' },
      data: { type: 'string' },
    },
  });
  const mode = values.mode;
  if (mode !== 'record' && mode !== 'verify' && mode !== 'rebuild')
    throw new Error('Use --mode record, verify or rebuild');
  const work = required(values.work, 'work');
  const version = required(values.version, 'version');
  assertVersion(version);
  const manifest = required(values.manifest, 'manifest');
  const tiers = loadTiers(values.tiers).map(
    ({ name, bbox: { north, east, south, west }, minzoom, maxzoom }) => ({
      name,
      bbox: { north, east, south, west },
      minzoom,
      maxzoom,
    }),
  );
  const names = tiers.map((tier) => 'extract-' + tier.name + '.pmtiles').sort();
  const extracts = join(work, 'extracts');
  check('extract filenames', readdirSync(extracts).sort(), names);
  const inputs = { format, version, tiers, extracts: fingerprint(extracts) };
  const tree = join(work, 'tree', version);
  if (mode === 'rebuild') {
    if (values.dem || values.data) throw new Error('Use verify to check DEM and data');
    const pin = JSON.parse(readFileSync(manifest, 'utf8')) as Record<string, unknown>;
    for (const [key, value] of Object.entries(inputs)) check(key, value, pin[key]);
    // Never mix an existing output with a fresh build. The first extract wins overlaps.
    mkdirSync(join(work, 'tree'), { recursive: true });
    mkdirSync(tree);
    const buildReport = join(work, 'manifest-' + version + '.json');
    // Reserve the report too, so another run's metadata cannot be overwritten.
    closeSync(openSync(buildReport, 'wx'));
    const result = await explode([
      '--out',
      tree,
      '--manifest',
      buildReport,
      ...(values.tiers ? ['--tiers', values.tiers] : []),
      ...names.map((name) => join(extracts, name)),
    ]);
    if (result !== 0) return result;
    check('vector tree', fingerprint(tree), pin['tree']);
    return 0;
  }
  const dem = required(values.dem, 'dem');
  const data = required(values.data, 'data');
  const snapshot = {
    ...inputs,
    tree: fingerprint(tree),
    dem: fingerprint(dem),
    data: fingerprint(data),
  };
  if (mode === 'record') {
    writeFileSync(manifest, JSON.stringify(snapshot, null, 2) + '\n', { flag: 'wx' });
  } else {
    const pin: unknown = JSON.parse(readFileSync(manifest, 'utf8'));
    check('full inventory', snapshot, pin);
  }
  return 0;
}
