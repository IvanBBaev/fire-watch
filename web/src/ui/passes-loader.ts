/**
 * The F15 satellite-pass section's state: which cell's prediction is held, and whether it
 * is usable.
 *
 * One document at a time — the cell under the map centre or the selected fire. It is fetched
 * only while the Layers panel is open (the section lives there), re-fetched when the cell
 * changes or the copy is older than {@link PASSES_REFETCH_AFTER_MS}, and never with
 * credentials: the request names a 0.5° cell and nothing else about the reader.
 *
 * The fetch is a plain GET the section makes on demand; it adds nothing to the polling
 * supervisor and no header to a map route (CI-7).
 */

import type { Clock } from '../core/ports.js';
import { parsePassesDocument, passesUrl, type PassesDoc } from '../core/passes.js';
import { passesStatus } from './passes.js';

/**
 * The server recomputes a cell every ten minutes (its bucket), so asking sooner would only
 * return the same bytes; asking later lets "next look" drift past a pass.
 */
export const PASSES_REFETCH_AFTER_MS = 10 * 60 * 1000;

/** Where the fixture build reads from when no template is configured. */
export const DEFAULT_PASSES_URL_TEMPLATE = '/api/v1/passes/{cell}';

/** The browser seams the loader uses; swapped in tests. */
export interface PassesLoaderDeps {
  readonly fetch: (url: string, signal: AbortSignal) => Promise<Response>;
  /** Monotonic — it only ever measures a copy's age. */
  readonly now: () => number;
  readonly urlTemplate: string;
}

export const browserPassesLoader = (
  clock: Pick<Clock, 'monotonicNow'>,
  urlTemplate: string | undefined,
): PassesLoaderDeps => ({
  fetch: (url, signal) => fetch(url, { credentials: 'omit', signal }),
  now: () => clock.monotonicNow(),
  urlTemplate: urlTemplate ?? DEFAULT_PASSES_URL_TEMPLATE,
});

// Only the cell currently in view can supply a forecast.
let activeRead: AbortController | undefined;

async function readPasses(
  cell: string,
  deps: PassesLoaderDeps,
  signal: AbortSignal,
): Promise<PassesDoc | null> {
  const response = await deps.fetch(passesUrl(deps.urlTemplate, cell), signal);
  if (!response.ok || signal.aborted) return null;
  const body: unknown = await response.json();
  return signal.aborted ? null : parsePassesDocument(body);
}

/** Fetch one cell's prediction; every failure ends as `unavailable`, never a throw. */
export async function loadPasses(cell: string, deps: PassesLoaderDeps): Promise<void> {
  const pending = { kind: 'loading', cell } as const;
  activeRead?.abort();
  const controller = new AbortController();
  activeRead = controller;
  const { signal } = controller;
  // A body reader can ignore abort, so settle independently of the transport.
  const cancelled = new Promise<null>((resolve) => {
    signal.addEventListener('abort', () => resolve(null), { once: true });
  });
  const timer = setTimeout(() => controller.abort(), 15_000);
  passesStatus.value = pending;
  let doc: PassesDoc | null;
  try {
    doc = await Promise.race([readPasses(cell, deps, signal), cancelled]);
    // The demo serves one fixed document. Per-cell routes must return the requested
    // half-degree cell and its centre (both axes end in .25 or .75).
    if (
      doc &&
      deps.urlTemplate.includes('{cell}') &&
      (doc.cell !== cell || doc.point.lat + '_' + doc.point.lon !== cell)
    )
      doc = null;
  } catch {
    doc = null;
  } finally {
    clearTimeout(timer);
    if (activeRead === controller) activeRead = undefined;
  }
  // A pan can return to the original cell while its first request is still in flight.
  if (passesStatus.peek() !== pending) return;
  passesStatus.value =
    doc === null
      ? { kind: 'unavailable', cell, fetchedAtMs: deps.now() }
      : { kind: 'ready', cell, doc, fetchedAtMs: deps.now() };
}

/**
 * Load `cell` unless a copy for it is already in hand (or on its way) and young enough.
 * An `unavailable` answer is also held for the refetch interval, so a build without a
 * server asks once, not on every render.
 */
export function ensurePasses(cell: string, deps: PassesLoaderDeps): void {
  const status = passesStatus.peek();
  if (status.kind !== 'idle' && status.cell === cell) {
    if (status.kind === 'loading') return;
    if (deps.now() - status.fetchedAtMs < PASSES_REFETCH_AFTER_MS) return;
  }
  void loadPasses(cell, deps);
}
