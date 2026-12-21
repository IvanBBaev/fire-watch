import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

import { afterEach, describe, expect, it } from 'vitest';

import { assets, fingerprint } from './asset-manifest.js';
import { explode, fileSource } from './explode.js';
import { buildArchive } from './pmtiles.js';
import { encodeMvt } from './test-support.js';

const roots: string[] = [];
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

function directory() {
  const root = mkdtempSync(join(tmpdir(), 'fw-assets-'));
  roots.push(root);
  return root;
}

describe('offline asset pins', () => {
  it('hashes names and content independently of location and rejects links or empty trees', () => {
    const a = directory();
    const b = directory();
    expect(() => fingerprint(a)).toThrow('Empty');
    for (const name of ['z', 'a']) writeFileSync(join(a, name), name);
    for (const name of ['a', 'z']) writeFileSync(join(b, name), name);
    expect(fingerprint(a)).toEqual(fingerprint(b));
    writeFileSync(join(b, 'z'), 'x');
    expect(fingerprint(a)).not.toEqual(fingerprint(b));
    symlinkSync(a, join(b, 'other'));
    expect(() => fingerprint(b)).toThrow('regular files');
  });
  it('rebuilds stored vector bytes in a fresh directory, pinning inputs before writing', async () => {
    const work = directory();
    const other = directory();
    const version = '20261010';
    const manifest = join(work, 'pin.json');
    const tiers = [
      {
        name: 'world',
        minzoom: 0,
        maxzoom: 0,
        bbox: { west: -180, east: 180, south: -85, north: 85 },
      },
    ];
    const archive = buildArchive([{ tile: { z: 0, x: 0, y: 0 }, data: gzipSync(encodeMvt([])) }]);
    const path = (root: string) => join(root, 'extracts', 'extract-world.pmtiles');
    for (const root of [work, other]) mkdirSync(join(root, 'extracts'));
    writeFileSync(path(work), archive);
    copyFileSync(path(work), path(other));
    const tree = (root: string) => join(root, 'tree', version);
    const build = async (outDir: string, input: string) => {
      const source = await fileSource(input);
      try {
        await explode({ source, outDir, tiers, labelFields: [] });
      } finally {
        await source.close();
      }
      return 0;
    };
    await build(tree(work), path(work));
    const dem = directory();
    const data = directory();
    writeFileSync(join(data, 'cache'), 'a');
    writeFileSync(join(dem, 'pixel'), 'b');
    const run = (mode: string, root: string) =>
      assets(
        [
          '--mode',
          mode,
          '--manifest',
          manifest,
          '--work',
          root,
          '--version',
          version,
          ...(mode === 'rebuild' ? [] : ['--data', data, '--dem', dem]),
        ],
        () => tiers,
        (args) => build(args[1] ?? '', args.at(-1) ?? ''),
      );
    expect(await run('record', work)).toBe(0);
    await expect(run('record', work)).rejects.toThrow('EEXIST');
    writeFileSync(path(other), 'changed');
    await expect(run('rebuild', other)).rejects.toThrow('extracts');
    copyFileSync(path(work), path(other));
    expect(await run('rebuild', other)).toBe(0);
    await expect(run('rebuild', other)).rejects.toThrow('EEXIST');
    expect(await run('verify', other)).toBe(0);
    writeFileSync(join(data, 'cache'), 'c');
    await expect(run('verify', other)).rejects.toThrow('full inventory');
  });
});
