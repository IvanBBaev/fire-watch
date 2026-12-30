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
import {
  lstat,
  mkdir,
  open,
  readdir,
  readFile,
  realpath,
  rename,
  rmdir,
  stat,
  unlink,
  writeFile,
} from 'node:fs/promises';
import { basename, dirname, join } from 'node:path';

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

/** Resolve linked parents before the fit creates any missing output directories. */
export async function canonicalFitDirectory(directory: string): Promise<string> {
  const missing: string[] = [];
  let current = directory;
  for (;;) {
    try {
      return join(await realpath(current), ...missing);
    } catch (error) {
      const parent = dirname(current);
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT' || parent === current) throw error;
      missing.unshift(basename(current));
      current = parent;
    }
  }
}

export interface TouchReservation {
  started(): void;
  recorded(): void;
}

/**
 * Once evaluation begins, a failed ledger write must not permit a second test.
 * Keep the reservation for manual reconciliation until the ledger is visible.
 */
export async function withFitLedgerLock<T>(
  path: string,
  run: (reservation: TouchReservation) => Promise<T>,
): Promise<T> {
  const lock = `${path}.lock`;
  await acquireFitLock(lock, 'test-season ledger');
  let pending = false;
  try {
    // The ledger writer creates its staging file exclusively. A leftover
    // entry makes that write impossible, so refuse before spending the test.
    const partial = `${path}.partial`;
    if ((await entryIfPresent(partial)) !== null) {
      throw new FitLockBusyError(
        `Test-season ledger staging path is occupied. Review the existing entry at ${partial}`,
      );
    }
    return await run({
      started() {
        pending = true;
      },
      recorded() {
        pending = false;
      },
    });
  } catch (error) {
    if (!pending) throw error;
    throw new Error(
      `Test evaluation started but was not recorded. Review the ledger lock retained at ${lock}`,
      { cause: error },
    );
  } finally {
    if (!pending) await rmdir(lock);
  }
}

export const FIT_OUTPUT_LOCK = '.fit.lock';

export async function withFitOutputLock<T>(outDir: string, run: () => Promise<T>): Promise<T> {
  const lock = join(outDir, FIT_OUTPUT_LOCK);
  await acquireFitLock(lock, 'fit output directory');
  try {
    return await run();
  } finally {
    await rmdir(lock);
  }
}

export class FitLockBusyError extends Error {}

async function acquireFitLock(lock: string, label: string): Promise<void> {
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

export async function entryIfPresent(path: string) {
  try {
    return await lstat(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return null;
  }
}

export interface FitOutput {
  readonly path: string;
  readonly text: string;
}

/**
 * Prepare every report under the output lock before replacing any previous file.
 * The final renames are individually atomic. Only clean up files we created.
 */
export async function writeFitOutputs(files: readonly FitOutput[]): Promise<void> {
  const staged = new Map<string, string>();
  try {
    for (const { path, text } of files) {
      const current = await entryIfPresent(path);
      if (current !== null && !current.isFile()) {
        throw new Error(`Fit output is not a regular file: ${path}`);
      }
      const partial = `${path}.partial`;
      const handle = await open(partial, 'wx');
      staged.set(partial, path);
      try {
        await handle.writeFile(text, 'utf8');
      } finally {
        await handle.close();
      }
    }
    for (const [partial, path] of staged) {
      await rename(partial, path);
      staged.delete(partial);
    }
  } finally {
    for (const partial of staged.keys()) await unlink(partial);
  }
}

/** Commit the test-season ledger separately before publishing any reports. */
export async function writeTextAtomic(path: string, text: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  const partial = `${path}.partial`;
  // Never follow a pre-existing staging link or overwrite an interrupted run's evidence.
  await writeFile(partial, text, { encoding: 'utf8', flag: 'wx' });
  await rename(partial, path);
}
