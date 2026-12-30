/**
 * The filesystem `SpArchiveReader` (TASKS C7) — read-only access to the same directory
 * layout `fs-archive-store` writes: chunk CSVs under their manifest-recorded relative
 * paths, the manifest at its fixed location. Every input must resolve inside the
 * selected archive, even if a restored directory still links to an older snapshot.
 */

import { readFile, realpath, stat } from 'node:fs/promises';
import { isAbsolute, relative, resolve, sep } from 'node:path';

import { MANIFEST_PATH } from '../../core/backfill/backfill-manifest.js';
import type { SpArchiveReader } from '../../core/ports/sp-archive-reader.js';

export function createFsSpArchiveReader(rootDir: string): SpArchiveReader {
  if (!isAbsolute(rootDir)) {
    throw new RangeError(`archive root must be an absolute path, got ${JSON.stringify(rootDir)}`);
  }
  const root = resolve(rootDir);

  const read = async (relativePath: string): Promise<string | null> => {
    const requireInside = (base: string, candidate: string): void => {
      const within = relative(base, candidate);
      if (within === '' || within === '..' || within.startsWith(`..${sep}`) || isAbsolute(within)) {
        throw new RangeError(
          `archive path escapes the archive root: ${JSON.stringify(relativePath)}`,
        );
      }
    };
    const target = resolve(root, relativePath);
    requireInside(root, target);
    try {
      const archive = await realpath(root);
      if (rootDir !== root) {
        // On POSIX, resolving link/.. lexically can silently select a different
        // archive. Check the original spelling before using the normalized path.
        const selected = await stat(rootDir, { bigint: true });
        const normalized = await stat(archive, { bigint: true });
        if (selected.dev !== normalized.dev || selected.ino !== normalized.ino) {
          throw new RangeError('archive root changes after path normalization');
        }
      }
      const file = await realpath(target);
      requireInside(archive, file);
      return await readFile(file, 'utf8');
    } catch (error) {
      if (isEnoent(error)) return null;
      throw error;
    }
  };

  return {
    readFile: read,
    readManifest: () => read(MANIFEST_PATH),
  };
}

function isEnoent(error: unknown): boolean {
  return (
    error instanceof Error && 'code' in error && (error as NodeJS.ErrnoException).code === 'ENOENT'
  );
}
