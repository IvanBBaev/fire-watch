/**
 * V2-A1 playback, the loading half: the lazy replay chunk (`playback-replay.tsx`), the
 * chosen window's body, and the draw the map controller takes (whose FIRMS credit comes
 * from the chunk, which is always loaded once a window is ready).
 *
 * The chunk holds the history parser, the GeoJSON builder, landing a fetched window and
 * the whole scrubber panel, so none of it is on the first-render or map path (CI-12,
 * `LAZY_ROLES`). It is imported the first time the panel opens or a window is chosen (a
 * `pb=` link), once, and every failure — the chunk, the network, a body this build cannot
 * replay — ends as `unavailable` with the map still live, never a throw.
 *
 * This module imports the chunk and the chunk imports the shell's state (`playback.ts`),
 * never this module, so the dependency stays one-way.
 */

import { effect, signal } from '@preact/signals';
import { useMemo } from 'preact/hooks';

import type { HistoryRange, PlaybackDraw } from '../core/playback.js';
import { useApp } from './context.js';
import { collectionFor, playbackCursor, playbackRange, playbackStatus } from './playback.js';
import type * as PlaybackReplay from './playback-replay.js';

type ReplayModule = typeof PlaybackReplay;

/** Undefined while not requested or loading, null after a failed attempt. */
export const replayModule = signal<ReplayModule | null | undefined>(undefined);

let pending: Promise<ReplayModule | null> | null = null;

/** Share a single import. A failed or stalled attempt can be retried on reopening. */
export function loadReplayModule(
  importReplay: () => Promise<ReplayModule> = () => import('./playback-replay.js'),
): Promise<ReplayModule | null> {
  if (pending !== null) return pending;
  replayModule.value = undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), 15_000);
  });
  // An import cannot be aborted. Only the race winner may update the panel.
  pending = Promise.race([importReplay(), deadline])
    .catch(() => null)
    .then((module) => {
      clearTimeout(timer);
      if (module === null) pending = null;
      replayModule.value = module;
      return module;
    });
  return pending;
}

/** The browser seams the loader uses; swapped in tests. */
export interface PlaybackLoaderDeps {
  readonly fetch: (url: string, signal: AbortSignal) => Promise<Response>;
  /** `{range}` is replaced with the window (`config.historyUrlTemplate`). */
  readonly urlTemplate: string;
}

export const browserPlaybackLoader = (urlTemplate: string): PlaybackLoaderDeps => ({
  fetch: (url, signal) => fetch(url, { credentials: 'omit', signal }),
  urlTemplate,
});

let activeRead: AbortController | null = null;

function cancelPlaybackRead(): void {
  activeRead?.abort();
  activeRead = null;
}

/** Fetch one window and land it; a later load, or a window no longer chosen, wins. */
export async function loadPlayback(range: HistoryRange, deps: PlaybackLoaderDeps): Promise<void> {
  cancelPlaybackRead();
  const controller = new AbortController();
  activeRead = controller;
  const { signal } = controller;
  playbackStatus.value = { kind: 'loading', range };
  const replay = await loadReplayModule();
  if (activeRead !== controller) return;
  if (playbackRange.peek() !== range) {
    cancelPlaybackRead();
    return;
  }

  // A stalled body must not keep the live map waiting for replay forever.
  const timer = setTimeout(() => controller.abort(), 15_000);
  const cancelled = new Promise<null>((resolve) => {
    signal.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        resolve(null);
      },
      { once: true },
    );
  });
  const loaded =
    replay === null
      ? null
      : await Promise.race([
          replay.fetchReplay(range, (url) => deps.fetch(url, signal), deps.urlTemplate),
          cancelled,
        ]);
  clearTimeout(timer);
  if (activeRead !== controller) return;
  activeRead = null;
  if (replay !== null && loaded !== null) replay.landReplay(range, loaded);
  else if (playbackRange.peek() === range) playbackStatus.value = { kind: 'unavailable', range };
}

/** Keep the chosen window loaded. Returns the disposer; the map pane runs it. */
export function startPlaybackSync(deps: PlaybackLoaderDeps): () => void {
  const stop = effect(() => {
    const range = playbackRange.value;
    if (range === null) {
      cancelPlaybackRead();
      return;
    }
    if (playbackStatus.value.kind === 'idle') void loadPlayback(range, deps);
  });
  return () => {
    stop();
    cancelPlaybackRead();
    if (playbackStatus.peek().kind === 'loading') playbackStatus.value = { kind: 'idle' };
  };
}

/**
 * What the map draws: the window's detections up to the cursor with the FIRMS credit on
 * the source, or `null` for live mode — so the map corner carries the credit exactly while
 * replayed detections are on screen (CI-13).
 */
export function usePlaybackDraw(): PlaybackDraw | null {
  const { clock, messages } = useApp();
  const collection = collectionFor.value;
  const cursor = playbackCursor.value;
  // A collection exists only once the replay chunk has landed it, so its credit is there.
  const credit = replayModule.value?.firmsCreditText;
  const attribution = useMemo(
    () => (credit === undefined ? '' : credit(clock, messages)),
    [credit, clock, messages],
  );
  return useMemo(
    () => (collection === null ? null : { collection, attribution, cursor }),
    [collection, attribution, cursor],
  );
}
