/**
 * File-system side of the parameter fit (TASKS D7): read the input directory with each
 * file's sha256, read and write the test-season ledger. What the bytes mean is decided in
 * `core/fit/fit-input.ts`; this only finds them.
 *
 * Layout (relative to the input root):
 * `firms/<product>/<year>/*.csv` (DS-1), `effis/modis.ba.poly.<year>.geojson` (DS-3),
 * `geo/detections.json` (DS-4, optional). Anything else is ignored, and every listing is
 * sorted so two runs over the same directory read in the same order.
 */

import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rmdir, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

export interface FitInputFile {
  /** Relative to the input root, `/`-separated. */
  readonly path: string;
  readonly text: string;
  readonly sha256: string;
}

export interface FitInputDir {
  /** DS-1 chunks with the product directory they sit in. */
  readonly firms: readonly (FitInputFile & { readonly product: string })[];
  /** DS-3 layers with their file name. */
  readonly effis: readonly (FitInputFile & { readonly fileName: string })[];
  readonly geo: FitInputFile | null;
}

/** A missing optional product directory is different from a missing input root. */
export async function isFitDirectory(root: string): Promise<boolean> {
  try {
    return (await stat(root)).isDirectory();
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === 'ENOENT' || code === 'ENOTDIR') return false;
    throw error;
  }
}

async function listDir(path: string): Promise<{ name: string; dir: boolean }[]> {
  try {
    const entries = await readdir(path, { withFileTypes: true });
    return entries
      .map((e) => ({ name: e.name, dir: e.isDirectory() }))
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
}

async function readInput(root: string, rel: string): Promise<FitInputFile> {
  const bytes = await readFile(join(root, rel));
  return {
    path: rel,
    text: bytes.toString('utf8'),
    sha256: createHash('sha256').update(bytes).digest('hex'),
  };
}

export async function readFitInputDir(root: string): Promise<FitInputDir> {
  const firms: (FitInputFile & { product: string })[] = [];
  for (const product of await listDir(join(root, 'firms'))) {
    if (!product.dir) continue;
    for (const year of await listDir(join(root, 'firms', product.name))) {
      if (!year.dir) continue;
      for (const file of await listDir(join(root, 'firms', product.name, year.name))) {
        if (file.dir || !file.name.endsWith('.csv')) continue;
        const rel = `firms/${product.name}/${year.name}/${file.name}`;
        firms.push({ ...(await readInput(root, rel)), product: product.name });
      }
    }
  }
  const effis: (FitInputFile & { fileName: string })[] = [];
  for (const file of await listDir(join(root, 'effis'))) {
    if (file.dir || !file.name.endsWith('.geojson')) continue;
    effis.push({ ...(await readInput(root, `effis/${file.name}`)), fileName: file.name });
  }
  const geoEntry = (await listDir(join(root, 'geo'))).find(
    (f) => !f.dir && f.name === 'detections.json',
  );
  const geo = geoEntry === undefined ? null : await readInput(root, 'geo/detections.json');
  return { firms, effis, geo };
}

/**
 * Serialise a requested test touch from before reading the ledger until its
 * replacement is visible. A second writer must not grade the same season
 * or discard a touch for a different input. Never remove another run's lock.
 */
export function withFitLedgerLock<T>(path: string, run: () => Promise<T>): Promise<T> {
  return withFitLock(`${path}.lock`, 'test-season ledger', run);
}

export const FIT_OUTPUT_LOCK = '.fit.lock';

export function withFitOutputLock<T>(outDir: string, run: () => Promise<T>): Promise<T> {
  return withFitLock(join(outDir, FIT_OUTPUT_LOCK), 'fit output directory', run);
}

export class FitLockBusyError extends Error {}

async function withFitLock<T>(lock: string, label: string, run: () => Promise<T>): Promise<T> {
  await mkdir(dirname(lock), { recursive: true });
  try {
    await mkdir(lock);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
      throw new FitLockBusyError(`${label} is locked. Check the fit run holding ${lock}`, {
        cause: error,
      });
    }
    throw error;
  }
  try {
    return await run();
  } finally {
    await rmdir(lock);
  }
}

/** Only an absent file gets the fallback. JSON null still has to pass the caller's validation. */
export async function readJsonIfPresent(path: string, missing: unknown = null): Promise<unknown> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as unknown;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return missing;
    throw error;
  }
}

/** Write-then-rename, so a crash never leaves a half-written ledger or report. */
export async function writeTextAtomic(path: string, text: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const partial = `${path}.partial`;
  await writeFile(partial, text, 'utf8');
  await rename(partial, path);
}
