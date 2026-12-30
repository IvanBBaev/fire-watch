import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { MANIFEST_PATH } from '../../core/backfill/backfill-manifest.js';
import { createFsSpArchiveReader } from './fs-sp-archive-reader.js';

describe('createFsSpArchiveReader', () => {
  let root = '';

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'fw-sp-archive-'));
  });

  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('requires an absolute archive root', () => {
    expect(() => createFsSpArchiveReader('relative/dir')).toThrow(/absolute/);
  });

  it('reads a file under the root and answers null for a missing one', async () => {
    const relativePath = 'firms/VIIRS_SNPP_SP/2020/VIIRS_SNPP_SP_2020-07-01_10d.csv';
    await mkdir(dirname(join(root, relativePath)), { recursive: true });
    await writeFile(join(root, relativePath), 'header\n', 'utf8');

    const reader = createFsSpArchiveReader(root);
    await expect(reader.readFile(relativePath)).resolves.toBe('header\n');
    await expect(reader.readFile('firms/nope.csv')).resolves.toBeNull();
  });

  it('reads the backfill manifest and answers null when absent', async () => {
    const reader = createFsSpArchiveReader(root);
    await expect(reader.readManifest()).resolves.toBeNull();

    await mkdir(dirname(join(root, MANIFEST_PATH)), { recursive: true });
    await writeFile(join(root, MANIFEST_PATH), '{"schema":1}', 'utf8');
    await expect(reader.readManifest()).resolves.toBe('{"schema":1}');
  });

  it('refuses a restored firms directory that still points to a different archive', async () => {
    const current = join(root, 'current');
    const old = join(root, 'old');
    await mkdir(current);
    await mkdir(join(old, 'firms'), { recursive: true });
    await writeFile(join(old, MANIFEST_PATH), '{}');
    await writeFile(join(old, 'firms', 'chunk.csv'), 'header\n');
    await symlink(join(old, 'firms'), join(current, 'firms'), 'junction');

    const reader = createFsSpArchiveReader(current);
    await expect(reader.readManifest()).rejects.toThrow(/escapes the archive root/);
    await expect(reader.readFile('firms/chunk.csv')).rejects.toThrow(/escapes the archive root/);
  });

  it('accepts a linked archive root and links that stay inside that archive', async () => {
    const archive = join(root, 'snapshot');
    const active = join(root, 'active');
    const data = join(archive, '..data');
    await mkdir(data, { recursive: true });
    await writeFile(join(data, 'chunk.csv'), 'header\n');
    await symlink(data, join(archive, 'firms'), 'junction');
    await symlink(archive, active, 'junction');

    const reader = createFsSpArchiveReader(active);
    await expect(reader.readFile('firms/chunk.csv')).resolves.toBe('header\n');
    await expect(reader.readManifest()).resolves.toBeNull();
  });

  it.skipIf(process.platform === 'win32')(
    'does not silently substitute an archive when normalizing a parent segment',
    async () => {
      const current = join(root, 'current');
      const child = join(root, 'older', 'child');
      await mkdir(join(current, 'firms'), { recursive: true });
      await mkdir(child, { recursive: true });
      await writeFile(join(current, MANIFEST_PATH), '{}');
      await writeFile(join(current, 'firms', 'chunk.csv'), 'header\n');
      await symlink(child, join(current, 'link'), 'dir');

      const ambiguous = createFsSpArchiveReader(`${current}/link/..`);
      await expect(ambiguous.readManifest()).rejects.toThrow(/archive root changes/);
      await expect(ambiguous.readFile('firms/chunk.csv')).rejects.toThrow(/archive root changes/);

      const missing = createFsSpArchiveReader(`${current}/missing/..`);
      await expect(missing.readManifest()).resolves.toBeNull();
      const same = createFsSpArchiveReader(`${current}/firms/..`);
      await expect(same.readManifest()).resolves.toBe('{}');
    },
  );

  it.each(['../outside.txt', '..', '/etc/passwd', ''])(
    'refuses a path that escapes the root: %j',
    async (relativePath) => {
      const reader = createFsSpArchiveReader(root);
      await expect(reader.readFile(relativePath)).rejects.toThrow(RangeError);
    },
  );
});
