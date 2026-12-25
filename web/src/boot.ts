/**
 * Composition root (review 08 §5.2.1): the only module that constructs adapters and
 * wires store ↔ feeds ↔ supervisor ↔ UI. Everything downstream receives its dependencies —
 * nothing below this file touches the real clock, randomness, `fetch`, `EventSource` or
 * the document's lifecycle events.
 */

import './styles.css';

import { h, render } from 'preact';

import { createBrowserAudioCue } from './adapters/audio-cue.js';
import { createBrowserGeolocator } from './adapters/browser-geolocation.js';
import { createEventSourceStreamSource } from './adapters/event-source.js';
import { createBrowserPageLifecycle } from './adapters/page-lifecycle.js';
import { createBrowserPageVisibility } from './adapters/page-visibility.js';
import { createMulberry32, entropySeed } from './adapters/seeded-rng.js';
import { createSystemClock } from './adapters/system-clock.js';
import { takeSignInToken } from './core/auth/entry.js';
import {
  DEFAULT_CONFIG,
  readDataSource,
  readLocalTiles,
  withDataSource,
  showsTool,
  withLocalTiles,
} from './core/config.js';
import {
  createFeedCoordinator,
  createPollingFeed,
  createServerTimeTracker,
  createSseFeed,
  createTransportSupervisor,
  fetchClientConfig,
} from './core/feed/index.js';
import { detectLocale, loadMessages } from './core/i18n/locale.js';
import { createImageryRefresh } from './core/imagery/index.js';
import { createFireEventStore } from './core/store/index.js';
import { readSnapshot, saveSnapshot } from './sw/snapshot.js';
import { App } from './ui/app.js';
import { deferredAuthClient, holdSignInToken, setAuthClient } from './ui/auth.js';
import { setImageryHandles } from './ui/imagery.js';
import { hideOverlays } from './ui/layers.js';
import { newSignalSound, startNewSignals } from './ui/new-signals.js';
import { setProtectedSitesEnabled } from './ui/protected-sites.js';
import { readStorage } from './ui/storage.js';
import { initTheme } from './ui/theme.js';

async function boot(): Promise<void> {
  // First, before any await, request or render (TASKS I1): a sign-in link's token leaves
  // the URL here, synchronously, so no later request, Referer, history entry or
  // third-party script can see it. The page reads it once, from the holder.
  holdSignInToken(takeSignInToken(window.location, window.history));
  setAuthClient(deferredAuthClient({ fetchFn: (input, init) => fetch(input, init) }));
  // The fragment as opened, before the app rewrites it: sync (V2-C5) leaves what a link
  // states on screen.
  const openedWith = window.location.hash;

  const clock = createSystemClock();
  const rng = createMulberry32(entropySeed());
  // One server-time tracker for the whole app (A1.6): the poller feeds it, the store's
  // tombstone ageing, the supervisor's staleness test and the UI's age copy all read it.
  const serverTime = createServerTimeTracker(clock);

  initTheme();
  const locale = detectLocale();
  document.documentElement.lang = locale;

  // Fleet control (ADR-003 D1): a tiny cached document that may switch the stream on or
  // stretch the poll interval; unreachable ⇒ the build-time defaults (A1.2).
  const [bootConfig, messages] = await Promise.all([
    fetchClientConfig(
      (input, init) => fetch(input, init),
      // `pnpm dev:live` builds with VITE_FIRE_WATCH_DATA=live; everything else reads fixtures.
      // FIRE_WATCH_LOCAL_TILES_DIR (dev/preview only) draws the outdoor style from a local
      // `infra/tiles/build.sh` output (with hillshade when a DEM mirror is served beside it);
      // unset, the default basemap is untouched.
      withLocalTiles(
        withDataSource(
          DEFAULT_CONFIG,
          readDataSource(import.meta.env['VITE_FIRE_WATCH_DATA'] as string | undefined),
        ),
        readLocalTiles(
          import.meta.env['VITE_FIRE_WATCH_LOCAL_TILES'] as string | undefined,
          location.origin,
          import.meta.env['VITE_FIRE_WATCH_LOCAL_DEM'] as string | undefined,
          import.meta.env['VITE_FIRE_WATCH_LOCAL_DEM_BOUNDS'] as string | undefined,
        ),
      ),
      () => console.warn('Client config unavailable. Using built-in defaults.'),
    ),
    loadMessages(locale),
  ]);

  const { config } = bootConfig;
  hideOverlays([
    ...(showsTool(config, 'passes') ? [] : (['swaths'] as const)),
    ...(showsTool(config, 'lightning') ? [] : (['lightning'] as const)),
  ]);
  setProtectedSitesEnabled(showsTool(config, 'protected_sites'));
  const store = createFireEventStore({ serverNow: serverTime.serverNow });
  const polling = createPollingFeed({
    config,
    clock,
    rng,
    serverTime,
    onFullSnapshot: (body) => {
      void saveSnapshot(config.snapshotUrl, body);
    },
  });
  let firstAttempt = true;
  polling.onOutcome((outcome) => {
    if (firstAttempt && outcome.kind === 'unusable' && outcome.status === null) {
      void readSnapshot(config.snapshotUrl, (snapshot) => store.showSaved(snapshot));
    }
    firstAttempt = false;
  });
  if (import.meta.env.PROD && 'serviceWorker' in navigator) {
    // Sandboxed frames can throw while accessing the serviceWorker getter.
    void Promise.resolve()
      .then(() => navigator.serviceWorker.register('/sw.js'))
      .catch(() => undefined);
  }
  const stream = createSseFeed({ config, clock, streamSource: createEventSourceStreamSource() });
  const supervisor = createTransportSupervisor({
    clock,
    serverNow: serverTime.serverNow,
    config: {
      pollIntervalMs: config.pollIntervalMs,
      staticFlipStaleMs: config.staticFlipStaleMs,
      hysteresisMs: config.sseReofferHysteresisMs,
      sseEnabled: config.sseEnabled,
    },
  });
  const coordinator = createFeedCoordinator({
    store,
    polling,
    stream,
    supervisor,
    lifecycle: createBrowserPageLifecycle(),
  });
  coordinator.start();

  // "New since you last looked" (TASKS F): the seen record, title badge and optional cue.
  startNewSignals({
    store,
    serverNow: serverTime.serverNow,
    visibility: createBrowserPageVisibility(),
    audio: createBrowserAudioCue(() => newSignalSound.peek()),
  });

  // Imagery handles (ADR-001 A2.3): the same document, re-read on every wake and reconnect
  // so a quota trip reaches open tabs. Never repeat a stalled boot read.
  createImageryRefresh({
    fetchFn: (input, init) => fetch(input, init),
    url: config.clientConfigUrl,
    lifecycle: createBrowserPageLifecycle(),
    onChange: setImageryHandles,
  }).start(bootConfig);

  const container = document.getElementById('app');
  if (container === null) {
    throw new Error('boot: #app container not found');
  }
  render(
    h(App, {
      store,
      clock,
      // The server-corrected clock (A1.6): staleness/age copy never trusts the device
      // clock alone.
      serverNow: serverTime.serverNow,
      config,
      // Constructed eagerly, called lazily: nothing here prompts until a control does.
      geolocator: createBrowserGeolocator(),
      initialLocale: locale,
      initialMessages: messages,
    }),
    container,
  );

  // After first paint: warm the lazy map chunk so Home's dynamic import resolves from
  // cache. Fire-and-forget — a failure here costs nothing, MapPane retries on mount.
  const prefetchMapChunk = (): void => {
    void import('./map/index.js').catch(() => {
      // Offline or blocked — the list-first shell stays fully usable.
    });
  };
  requestAnimationFrame(() => {
    setTimeout(prefetchMapChunk, 0);
    // V2-C5: a browser that had a session syncs its preferences — a lazy chunk, after
    // first paint; a signed-out reader never loads it or sends a request for it.
    if (readStorage('fw:account-hint') !== null) {
      void import('./ui/preferences-sync.js')
        .then((sync) => {
          sync.startPreferencesSync(openedWith);
        })
        .catch(() => undefined);
    }
  });
}

void boot();
