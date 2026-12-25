/**
 * The Layers panel's state (TASKS G4): which EFFIS context overlays the reader chose, what
 * the server's proxy copies say about themselves, and the payload the map draws.
 *
 * The choice is persisted (`fw:layers`): an overlay spends nothing metered — the proxy
 * serves one cached file to everyone — so a reader who wants the fire-danger layer on
 * should not have to ask again every visit. Imagery is the opposite case and stays
 * per-session (`ui/imagery.ts`).
 *
 * The browser only ever fetches the proxy's paths (ADR-001 A1.2), without a query string
 * (the proxy refuses one), and only for an overlay the reader switched on — so a build
 * without a server (fixtures, e2e) never asks for either while the overlays are off, and
 * shows them as unavailable when a reader switches one on.
 *
 * {@link parseOverlayParam} / {@link formatOverlayParam} / {@link setOverlays} are the
 * typed seam for putting the choice in the URL fragment; this module does not touch it.
 */

import { batch, computed, effect, signal } from '@preact/signals';
import { CREDITS, ecmwfComponents, renderCredit, utcDayStartMs } from '@fire-watch/contracts';

import type { Messages } from '../core/i18n/messages.js';
import type { Clock } from '../core/ports.js';
import { parseFireOutlineOverlay, type FireOutlineOverlayBody } from '../core/fire-outlines.js';
import { parseLightningOverlay, type LightningOverlayBody } from '../core/lightning.js';
import { parsePassSwaths, type PassSwathsDoc } from '../core/pass-swaths.js';
import { parseWindOverlay, type WindOverlayBody } from '../core/wind.js';
import { creditRenderContext } from './logic/credits.js';
import { readStorage, writeStorage } from './storage.js';

export type OverlayId = 'fwi' | 'ba' | 'wind' | 'swaths' | 'lightning' | 'outlines';

/** Canonical order: the order the panel lists them and the URL spells them. */
export const OVERLAY_IDS: readonly OverlayId[] = [
  'fwi',
  'ba',
  'wind',
  'swaths',
  'lightning',
  'outlines',
];

/** The EFFIS overlays; `wind` (F14, ECMWF) and `swaths` (F15, CelesTrak) are not EFFIS's. */
export const EFFIS_OVERLAY_IDS: readonly OverlayId[] = ['fwi', 'ba'];

export const LAYERS_PANEL_ID = 'fw-layers-panel';
export const LAYERS_STORAGE_KEY = 'fw:layers';
export const LAYERS_PANEL_STORAGE_KEY = 'fw:layers-panel';

/** The proxy's paths — same origin, like `/api`; never an EFFIS or ECMWF URL. */
export const OVERLAY_URLS: Readonly<Record<OverlayId, string>> = {
  fwi: '/overlays/effis/fwi.png',
  ba: '/overlays/effis/ba.json',
  wind: '/overlays/wind/latest.json',
  swaths: '/overlays/passes/swaths.json',
  lightning: '/overlays/lightning/recent.json',
  outlines: '/overlays/outlines/active.json',
};

/**
 * A copy older than this is re-fetched when the overlay is switched on again. The proxy's
 * own edge TTL is ten minutes, so asking sooner would only return the same bytes.
 */
export const OVERLAY_REFETCH_AFTER_MS = 15 * 60 * 1000;

/**
 * The FWI legend: EFFIS's own six danger classes for `mf010.fwi`, with the colours its
 * PNG paints them in (read off the live layer legend, 2026-09-28) after the map mutes them:
 * the raster is drawn at `EFFIS_FWI_SATURATION` (`map/effis-overlays.ts`) so that "very high"
 * and "extreme" leave the red band fire owns, and these are the same six colours put through
 * the same step. `effis-overlays.test.ts` holds the two together. `upper` is the class's exclusive FWI ceiling; `null` for the open top class.
 */
export const FWI_CLASSES = [
  { color: '#b9dcc6', upper: 11.2 },
  { color: '#b6bd8a', upper: 21.3 },
  { color: '#a89357', upper: 38.0 },
  { color: '#977250', upper: 50.0 },
  { color: '#662c2f', upper: 70.0 },
  { color: '#251118', upper: null },
] as const;

/**
 * The FWI forecast day the reader picked (V2-B1): 0 is today's EFFIS index, 1 … 9 the
 * days ahead from the GWIS `ecmwf.fwi` forecast, relayed by the proxy as published. The
 * proxy serves one allow-listed file per day; the browser never names a date.
 */
export const FWI_FORECAST_DAYS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
export type FwiForecastDay = (typeof FWI_FORECAST_DAYS)[number];

/** The proxy path for a forecast day: today's file, or `fwi-d<n>.png` for a day ahead. */
export function fwiOverlayUrl(day: FwiForecastDay): string {
  return day === 0 ? OVERLAY_URLS.fwi : `/overlays/effis/fwi-d${String(day)}.png`;
}

/**
 * The UTC date (`YYYY-MM-DD`) a forecast day should be for, counted from `todayIso`'s UTC
 * date — the date the proxy's `valid_for` names when its copy is up to date.
 */
export function expectedFwiDate(todayIso: string, day: FwiForecastDay): string | null {
  const start = Date.parse(`${todayIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(start)) return null;
  return new Date(start + day * 86_400_000).toISOString().slice(0, 10);
}

// ── URL seam ────────────────────────────────────────────────────────────────

/**
 * `fwi,ba` → the overlays it names, in canonical order. Unknown and repeated tokens are
 * dropped, so a link from a newer build still opens; `null` (no parameter) stays `null`,
 * which is not the same as `''` (explicitly none).
 */
export function parseOverlayParam(raw: string | null): readonly OverlayId[] | null {
  if (raw === null) return null;
  const tokens = new Set(raw.split(',').map((token) => token.trim()));
  return OVERLAY_IDS.filter((id) => tokens.has(id) && !hiddenOverlays.has(id));
}

/** Overlays the launch list keeps off (R5-UX-6): never listed, drawn or taken from a link. */
let hiddenOverlays: ReadonlySet<OverlayId> = new Set();

/**
 * Applied once at boot, before the map mounts. A choice remembered from a time the overlay
 * was shown stays in storage until the reader next changes a layer, but is not on screen.
 */
export function hideOverlays(ids: readonly OverlayId[]): void {
  hiddenOverlays = new Set(ids);
  chosenOverlays.value = chosenOverlays.peek().filter((id) => !hiddenOverlays.has(id));
}

/** The canonical spelling of a choice; `''` for none. */
export function formatOverlayParam(ids: readonly OverlayId[]): string {
  return OVERLAY_IDS.filter((id) => ids.includes(id)).join(',');
}

/**
 * The `ov=` token for the static hot-source mask (TASKS F16). It is not an
 * {@link OverlayId}: the mask is a build asset with no proxy copy, status or refetch, and
 * its choice lives in `static-sources.ts` (`fw:static-sources`). It shares the member so a
 * copied link carries every layer the reader had on; {@link parseOverlayParam} ignores it.
 */
export const STATIC_SOURCES_OVERLAY_TOKEN = 'static';

/** What an `ov=` value says about the mask; `null` (no parameter) stays `null`. */
export function parseStaticSourcesParam(raw: string | null): boolean | null {
  if (raw === null) return null;
  return raw.split(',').some((token) => token.trim() === STATIC_SOURCES_OVERLAY_TOKEN);
}

/**
 * The `ov=` token for the Natura 2000 protected sites (V2-F1) — a build asset like the
 * mask, so not an {@link OverlayId}; its choice lives in `protected-sites.ts`.
 */
export const PROTECTED_SITES_OVERLAY_TOKEN = 'natura';

/** What an `ov=` value says about the protected sites; `null` (no parameter) stays `null`. */
export function parseProtectedSitesParam(raw: string | null): boolean | null {
  if (raw === null) return null;
  return raw.split(',').some((token) => token.trim() === PROTECTED_SITES_OVERLAY_TOKEN);
}

/**
 * The whole `ov=` value: the overlays in canonical order, then the mask, then the
 * protected sites; `''` for none.
 */
export function formatLayersParam(
  ids: readonly OverlayId[],
  staticSources: boolean,
  protectedSites = false,
): string {
  const tokens = [formatOverlayParam(ids)];
  if (staticSources) tokens.push(STATIC_SOURCES_OVERLAY_TOKEN);
  if (protectedSites) tokens.push(PROTECTED_SITES_OVERLAY_TOKEN);
  return tokens.filter((token) => token !== '').join(',');
}

// ── The choice ──────────────────────────────────────────────────────────────

export const chosenOverlays = signal<readonly OverlayId[]>(
  parseOverlayParam(readStorage(LAYERS_STORAGE_KEY)) ?? [],
);

/** Replace the choice (canonicalised) and remember it. */
export function setOverlays(ids: readonly OverlayId[]): void {
  const next = parseOverlayParam(formatOverlayParam(ids)) ?? [];
  if (formatOverlayParam(next) !== formatOverlayParam(chosenOverlays.peek())) {
    chosenOverlays.value = next;
  }
  writeStorage(LAYERS_STORAGE_KEY, formatOverlayParam(next));
}

export function toggleOverlay(id: OverlayId): void {
  const current = chosenOverlays.peek();
  setOverlays(current.includes(id) ? current.filter((entry) => entry !== id) : [...current, id]);
}

/** Any EFFIS overlay chosen — the credits page then owes the EFFIS credit (`layer:effis`). */
export const effisChosen = computed(() =>
  chosenOverlays.value.some((id) => EFFIS_OVERLAY_IDS.includes(id)),
);

/** Wind chosen — the credits page then owes the five ECMWF components (`derived:ecmwf`). */
export const windChosen = computed(() => chosenOverlays.value.includes('wind'));

/** Swaths chosen (F15) — the panel then prints the CelesTrak credit, the map corner too. */
export const swathsChosen = computed(() => chosenOverlays.value.includes('swaths'));

/** Lightning chosen (F18) — the panel then prints the EUMETSAT credit, the map corner too. */
export const lightningChosen = computed(() => chosenOverlays.value.includes('lightning'));

/** Estimated outlines chosen (V2-A4) — the panel then prints the FIRMS credit beside them. */
export const outlinesChosen = computed(() => chosenOverlays.value.includes('outlines'));

/**
 * The forecast day on screen. Per session, never persisted: a remembered "+3" would be a
 * different date on the next visit, and the reader who comes back expects today's index.
 */
export const fwiDay = signal<FwiForecastDay>(0);

/** A forecast copy is GWIS's — the credits page then owes the GWIS credit (`layer:gwis`). */
export const gwisChosen = computed(() => chosenOverlays.value.includes('fwi') && fwiDay.value > 0);

/**
 * A raster of the day the reader left: dropped from the map at once, its object URL
 * revoked the next time the loader runs (the loader owns the revoke seam).
 */
let orphanedFwiUrl: string | null = null;

/** Pick a forecast day. The previous day's raster leaves the map; the sync loads the new one. */
export function setFwiDay(day: FwiForecastDay): void {
  if (day === fwiDay.peek()) return;
  activeReads.get('fwi')?.abort();
  const held = payloads.peek().fwi;
  if (held !== null) orphanedFwiUrl = held;
  payloads.value = { ...payloads.peek(), fwi: null };
  setStatus('fwi', IDLE);
  fwiDay.value = day;
}

/** The GWIS credit, rendered from the contracts registry exactly as `/credits` renders it. */
export function gwisCreditText(
  clock: Pick<Clock, 'epochNow'>,
  messages: Pick<Messages, 'appTitle'>,
): string {
  const credit = CREDITS.find((entry) => entry.id === 'gwis');
  return credit === undefined ? '' : renderCredit(credit, creditRenderContext(clock, messages));
}

/**
 * The five ECMWF components, rendered from the contracts registry. The Terms owe them
 * together, so the panel prints all five or none — never a partial credit.
 */
export function ecmwfCreditTexts(
  clock: Pick<Clock, 'epochNow'>,
  messages: Pick<Messages, 'appTitle'>,
): readonly string[] {
  const context = creditRenderContext(clock, messages);
  return ecmwfComponents().map((credit) => renderCredit(credit, context));
}

/**
 * The EFFIS credit, rendered from the contracts registry exactly as `/credits` renders it
 * — the panel prints it beside the overlays and the burnt-area source carries it into the
 * map corner. Never retyped here.
 */
export function effisCreditText(
  clock: Pick<Clock, 'epochNow'>,
  messages: Pick<Messages, 'appTitle'>,
): string {
  const credit = CREDITS.find((entry) => entry.id === 'effis');
  return credit === undefined ? '' : renderCredit(credit, creditRenderContext(clock, messages));
}

// ── The panel's disclosure ──────────────────────────────────────────────────

export const layersPanelOpen = signal(readStorage(LAYERS_PANEL_STORAGE_KEY) === 'open');

export function setLayersPanelOpen(open: boolean): void {
  layersPanelOpen.value = open;
  writeStorage(LAYERS_PANEL_STORAGE_KEY, open ? 'open' : 'closed');
}

// ── What the proxy said ─────────────────────────────────────────────────────

export type OverlayStatus =
  | { readonly kind: 'idle' }
  | { readonly kind: 'loading' }
  /** No copy to show: no server, the proxy has none yet (503), or a body we cannot use. */
  | { readonly kind: 'unavailable' }
  | {
      readonly kind: 'ready';
      /** `suspect`: the A2.2 pass-through — shown, but flagged. */
      readonly state: 'current' | 'suspect';
      /** When EFFIS made this copy available — the proxy's recorded instant, never ours. */
      readonly availableAt: string;
      /** The UTC date a daily layer is *for* (FWI); `null` for a "latest" layer. */
      readonly validFor: string | null;
      /** The forecast step's valid instant (wind, F14); absent for the EFFIS layers. */
      readonly validAt?: string;
      /**
       * How soon after it arrived a copy whose `validAt` has passed is asked for again;
       * absent means `overlay-refresh.ts`'s default. Lightning (F18) sets its own.
       */
      readonly retryAfterMs?: number;
      /** Our monotonic clock when the copy arrived — only for deciding when to re-fetch. */
      readonly fetchedAtMs: number;
    };

const IDLE: OverlayStatus = { kind: 'idle' };

export const overlayStatus = signal<Readonly<Record<OverlayId, OverlayStatus>>>({
  fwi: IDLE,
  ba: IDLE,
  wind: IDLE,
  swaths: IDLE,
  lightning: IDLE,
  outlines: IDLE,
});

interface OverlayPayloads {
  readonly fwi: string | null;
  readonly ba: object | null;
  readonly wind: WindOverlayBody | null;
  readonly swaths: PassSwathsDoc | null;
  readonly lightning: LightningOverlayBody | null;
  readonly outlines: FireOutlineOverlayBody | null;
}

const payloads = signal<OverlayPayloads>({
  fwi: null,
  ba: null,
  wind: null,
  swaths: null,
  lightning: null,
  outlines: null,
});

/** What the map draws: a chosen overlay with a usable copy, nothing else. */
export const effisOverlayPayload = computed(() => {
  const chosen = chosenOverlays.value;
  const { fwi, ba } = payloads.value;
  return {
    fwiImageUrl: chosen.includes('fwi') ? fwi : null,
    burntAreas: chosen.includes('ba') ? ba : null,
  };
});

/** The wind forecast step the map draws, or `null` (F14). */
export const windOverlayPayload = computed(() =>
  chosenOverlays.value.includes('wind') ? payloads.value.wind : null,
);

/** The satellite swath document the map draws from, or `null` (F15). */
export const passSwathsPayload = computed(() =>
  chosenOverlays.value.includes('swaths') ? payloads.value.swaths : null,
);

/** The recent-flashes body the map draws from, or `null` (F18). */
export const lightningOverlayPayload = computed(() =>
  chosenOverlays.value.includes('lightning') ? payloads.value.lightning : null,
);

/** The estimated outlines the map draws, or `null` (V2-A4). */
export const fireOutlinesPayload = computed(() =>
  chosenOverlays.value.includes('outlines') ? payloads.value.outlines : null,
);

/**
 * The latest outlines body, chosen or not — the event panel reads its own event's area from
 * it once anything loaded it. `null` until then, and after a failed or stale load.
 */
export const fireOutlinesBody = computed(() => payloads.value.outlines);

/** The browser seams the loader uses; swapped in tests. */
export interface OverlayLoaderDeps {
  readonly fetch: (url: string, signal: AbortSignal) => Promise<Response>;
  readonly createObjectURL: (blob: Blob) => string;
  readonly revokeObjectURL: (url: string) => void;
  readonly now: () => number;
  /** Per-overlay URL overrides — the fixtures build points `wind` at a committed file. */
  readonly urls?: Readonly<Partial<Record<OverlayId, string>>> | undefined;
  readonly allowSwaths?: boolean;
}

/** The real browser seams; `now` is monotonic — it only ever measures a copy's age. */
export const browserOverlayLoader = (
  clock: Pick<Clock, 'monotonicNow'>,
  urls?: Readonly<Partial<Record<OverlayId, string>>>,
): OverlayLoaderDeps => ({
  fetch: (url, signal) => fetch(url, { credentials: 'omit', signal }),
  createObjectURL: (blob) => URL.createObjectURL(blob),
  revokeObjectURL: (url) => {
    URL.revokeObjectURL(url);
  },
  now: () => clock.monotonicNow(),
  allowSwaths: urls?.swaths !== undefined,
  urls,
});

function setStatus(id: OverlayId, status: OverlayStatus): void {
  overlayStatus.value = { ...overlayStatus.peek(), [id]: status };
}

const UTC_TIME = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?Z$/u;

function headerDate(response: Response, name: string): string | null {
  const value = response.headers.get(name);
  return value !== null && UTC_TIME.test(value) && utcDayStartMs(value.slice(0, 10)) !== null
    ? value
    : null;
}

function isFeatureCollection(value: unknown): value is { type: 'FeatureCollection' } {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { type?: unknown }).type === 'FeatureCollection' &&
    Array.isArray((value as { features?: unknown }).features)
  );
}

/** Fetch one overlay's proxy copy; every failure ends as `unavailable`, never a throw. */
export async function loadOverlay(id: OverlayId, deps: OverlayLoaderDeps): Promise<void> {
  if (id === 'wind') {
    await loadWind(deps);
    return;
  }
  if (id === 'swaths') {
    if (deps.allowSwaths === false) {
      activeReads.get(id)?.abort();
      dropOverlay(id);
      return;
    }
    await loadSwaths(deps);
    return;
  }
  if (id === 'lightning') {
    await loadLightning(deps);
    return;
  }
  if (id === 'outlines') {
    await loadOutlines(deps);
    return;
  }
  const day = fwiDay.peek();
  if (id === 'fwi' && orphanedFwiUrl !== null) {
    deps.revokeObjectURL(orphanedFwiUrl);
    orphanedFwiUrl = null;
  }
  const { pending, signal, wait, finish } = beginLoad(id);
  try {
    const response = await wait(
      deps.fetch(id === 'fwi' ? fwiOverlayUrl(day) : OVERLAY_URLS[id], signal),
    );
    if (overlayStatus.peek()[id] !== pending) return;
    const availableAt = headerDate(response, 'x-fire-watch-overlay-available-at');
    const state = response.headers.get('x-fire-watch-overlay-state');
    if (!response.ok || availableAt === null || (state !== 'current' && state !== 'suspect')) {
      throw new Error('unavailable');
    }
    const validFor = response.headers.get('x-fire-watch-overlay-valid-for');
    let copy: Pick<OverlayPayloads, 'fwi'> | Pick<OverlayPayloads, 'ba'>;
    if (id === 'fwi') {
      const blob = await wait(response.blob());
      if (overlayStatus.peek()[id] !== pending) return;
      copy = { fwi: deps.createObjectURL(blob) };
    } else {
      const body: unknown = await wait(response.json());
      if (overlayStatus.peek()[id] !== pending) return;
      if (!isFeatureCollection(body)) throw new Error('invalid burnt areas');
      copy = { ba: body };
    }
    const previous = id === 'fwi' ? payloads.peek().fwi : null;
    batch(() => {
      payloads.value = { ...payloads.peek(), ...copy };
      setStatus(id, {
        kind: 'ready',
        state,
        availableAt,
        validFor: utcDayStartMs(validFor) === null ? null : validFor,
        fetchedAtMs: deps.now(),
      });
    });
    if (previous !== null) deps.revokeObjectURL(previous);
  } catch {
    if (overlayStatus.peek()[id] !== pending) return;
    const previous = id === 'fwi' ? payloads.peek().fwi : null;
    dropOverlay(id);
    if (previous !== null) deps.revokeObjectURL(previous);
  } finally {
    finish();
  }
}

function loadWind(deps: OverlayLoaderDeps): Promise<void> {
  return loadDropping('wind', deps, parseWindOverlay, (body) => ({
    availableAt: body.available_at,
    validAt: body.valid_at,
  }));
}

function loadSwaths(deps: OverlayLoaderDeps): Promise<void> {
  return loadDropping('swaths', deps, parsePassSwaths, (body) => ({
    availableAt: body.computed_for,
    validAt: body.computed_for,
  }));
}

/**
 * How soon a lightning copy is asked for again. Products arrive every 10 minutes and the
 * proxy's `max-age` is 60 s, so five minutes keeps the newest flashes at most one product
 * behind without polling harder than the worker refreshes.
 */
export const LIGHTNING_RETRY_MS = 5 * 60 * 1000;

type DatedOverlay = 'wind' | 'swaths' | 'lightning' | 'outlines';

// The reader may return to the same day while a response or its body is in flight.
// Each load owns a distinct status even when the URL is unchanged.
const activeReads = new Map<OverlayId, AbortController>();

function beginLoad(id: OverlayId) {
  activeReads.get(id)?.abort();
  const controller = new AbortController();
  activeReads.set(id, controller);
  const { signal } = controller;
  // Share one deadline across headers and body. A reader that ignores abort
  // must still release its loading status and discard the old map copy.
  const interrupted = new Promise<never>((_, reject) => {
    signal.addEventListener('abort', () => reject(new Error('overlay read aborted')), {
      once: true,
    });
  });
  const timer = setTimeout(() => controller.abort(), 15_000);
  const pending = { kind: 'loading' } as const;
  setStatus(id, pending);
  return {
    pending,
    signal,
    wait: <T>(read: Promise<T>) => Promise.race([read, interrupted]),
    finish: () => {
      clearTimeout(timer);
      if (activeReads.get(id) === controller) activeReads.delete(id);
    },
  };
}

function dropOverlay(id: OverlayId): void {
  batch(() => {
    payloads.value = { ...payloads.peek(), [id]: null };
    setStatus(id, { kind: 'unavailable' });
  });
}

/**
 * A dated copy must not remain on the map beside an unavailable panel. Only the
 * request that still owns the loading status may replace or drop the copy.
 */
async function loadDropping<K extends DatedOverlay>(
  id: K,
  deps: OverlayLoaderDeps,
  parse: (value: unknown) => OverlayPayloads[K] | null,
  dates: (body: NonNullable<OverlayPayloads[K]>) => { availableAt: string; validAt: string },
  retryAfterMs?: number,
): Promise<void> {
  const { pending, signal, wait, finish } = beginLoad(id);
  try {
    const response = await wait(deps.fetch(deps.urls?.[id] ?? OVERLAY_URLS[id], signal));
    const body = response.ok ? parse(await wait(response.json())) : null;
    if (body === null) throw new Error('unavailable');
    if (overlayStatus.peek()[id] !== pending) return;
    batch(() => {
      payloads.value = { ...payloads.peek(), [id]: body };
      setStatus(id, {
        kind: 'ready',
        state: 'current',
        ...dates(body),
        validFor: null,
        ...(retryAfterMs === undefined ? {} : { retryAfterMs }),
        fetchedAtMs: deps.now(),
      });
    });
  } catch {
    if (overlayStatus.peek()[id] === pending) dropOverlay(id);
  } finally {
    finish();
  }
}

/** Lightning dates itself by `covered_through`, the end of the newest product merged. */
function loadLightning(deps: OverlayLoaderDeps): Promise<void> {
  return loadDropping(
    'lightning',
    deps,
    parseLightningOverlay,
    (body) => ({ availableAt: body.available_at, validAt: body.covered_through }),
    LIGHTNING_RETRY_MS,
  );
}

/**
 * How soon an outlines copy is asked for again. The worker redraws on the identity cadence
 * and the proxy's `max-age` is 60 s; five minutes keeps an outline at most a few passes
 * behind its detections without polling harder than they change.
 */
export const OUTLINES_RETRY_MS = 5 * 60 * 1000;

/**
 * The outlines body dates itself (`computed_at`, the pass that last confirmed it), like the
 * lightning body: a fixture or a revalidated copy cannot relabel itself. `validAt` is that
 * instant, already past, so `overlay-refresh.ts` asks again {@link OUTLINES_RETRY_MS} after
 * each copy arrives. Every failure — including the route's 503 for a stopped or stale pass —
 * drops the held copy and ends as `unavailable`, never a throw: an outline the pass no
 * longer confirms must not stay on the map.
 */
export function loadOutlines(deps: OverlayLoaderDeps): Promise<void> {
  return loadDropping(
    'outlines',
    deps,
    parseFireOutlineOverlay,
    (body) => ({ availableAt: body.computed_at, validAt: body.computed_at }),
    OUTLINES_RETRY_MS,
  );
}

/**
 * Keep every chosen overlay loaded: fetch it when it is switched on and has no copy (or an
 * old one). Returns the disposer. The map pane runs it for the page's lifetime.
 */
export function startOverlaySync(deps: OverlayLoaderDeps): () => void {
  return effect(() => {
    // A new forecast day resets the FWI status to idle, so reading it here reloads.
    void fwiDay.value;
    for (const id of chosenOverlays.value) {
      const status = overlayStatus.peek()[id];
      if (status.kind === 'loading') continue;
      if (status.kind === 'ready' && deps.now() - status.fetchedAtMs < OVERLAY_REFETCH_AFTER_MS) {
        continue;
      }
      void loadOverlay(id, deps);
    }
  });
}

/** Test seam: forget every copy and status. */
export function resetOverlaysForTest(): void {
  for (const controller of activeReads.values()) controller.abort();
  activeReads.clear();
  hiddenOverlays = new Set();
  chosenOverlays.value = [];
  overlayStatus.value = {
    fwi: IDLE,
    ba: IDLE,
    wind: IDLE,
    swaths: IDLE,
    lightning: IDLE,
    outlines: IDLE,
  };
  payloads.value = {
    fwi: null,
    ba: null,
    wind: null,
    swaths: null,
    lightning: null,
    outlines: null,
  };
  layersPanelOpen.value = false;
  fwiDay.value = 0;
  orphanedFwiUrl = null;
}
