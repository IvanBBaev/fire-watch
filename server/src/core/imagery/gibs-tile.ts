/**
 * Which NASA GIBS tiles the relay will fetch, and how often (R5-SEC-8; review 28 E-8).
 *
 * The event page's before/after comparison used to load its tiles from NASA directly, which
 * told NASA each reader's address and the fire they were looking at. The API fetches them
 * instead. A relay for strangers must not become an open proxy, so a request can choose only
 * three integers and a date, each held to the product's own extent: one layer, one zoom, the
 * tiles over `POLLING_BBOX`, and days that have happened since the archive begins.
 */

import { POLLING_BBOX, type BoundingBox } from '../config/polling-bbox.js';
import type { Clock, EpochMs } from '../ports/clock.js';
import type { GibsTileClient } from '../ports/gibs-tile-client.js';

/** The only layer and zoom relayed (`web/src/core/before-after.ts` draws no other). */
export const GIBS_LAYER = 'VIIRS_SNPP_CorrectedReflectance_TrueColor';
export const GIBS_MATRIX_SET = 'GoogleMapsCompatible_Level9';
export const GIBS_ZOOM = 9;

/** The oldest event is from DS-1's first season (2020); the panel steps back 31 days. */
export const GIBS_EARLIEST_DAY = '2019-12-01';

/** The comparison view reaches less than one tile past the event at its centre. */
const MARGIN_TILES = 1;

const DAY_MS = 86_400_000;

export interface GibsTile {
  /** `YYYY-MM-DD`, UTC. */
  readonly day: string;
  readonly x: number;
  readonly y: number;
}

/**
 * The tile three path segments name, or null. Only the canonical spelling is accepted, so
 * one tile has one URL and one cache entry.
 */
export function parseGibsTile(day: string, y: string, xFile: string): GibsTile | null {
  const row = /^(0|[1-9]\d{0,2})$/u.exec(y);
  const column = /^(0|[1-9]\d{0,2})\.jpg$/u.exec(xFile);
  if (row === null || column === null || !/^\d{4}-\d{2}-\d{2}$/u.test(day)) return null;
  const ms = Date.parse(`${day}T00:00:00Z`);
  // `2026-02-30` parses in some engines and rolls over; the round trip refuses it.
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== day) return null;
  return { day, x: Number(column[1]), y: Number(row[1]) };
}

export function isServedGibsTile(
  tile: GibsTile,
  now: EpochMs,
  box: BoundingBox = POLLING_BBOX.values,
): boolean {
  const today = new Date(now).toISOString().slice(0, 10);
  if (tile.day < GIBS_EARLIEST_DAY || tile.day > today) return false;
  return (
    tile.x >= tileX(box.west) - MARGIN_TILES &&
    tile.x <= tileX(box.east) + MARGIN_TILES &&
    tile.y >= tileY(box.north) - MARGIN_TILES &&
    tile.y <= tileY(box.south) + MARGIN_TILES
  );
}

function tileX(lon: number): number {
  return Math.floor(((lon + 180) / 360) * 2 ** GIBS_ZOOM);
}

function tileY(lat: number): number {
  const sin = Math.sin((lat * Math.PI) / 180);
  return Math.floor((0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * 2 ** GIBS_ZOOM);
}

/** GIBS keeps reprocessing a mosaic for a day or two; after that it is as good as fixed. */
export function gibsTileTtlMs(day: string, now: EpochMs): number {
  return now - Date.parse(`${day}T00:00:00Z`) >= 3 * DAY_MS ? 7 * DAY_MS : 3_600_000;
}

export type GibsTileLookup =
  | { readonly ok: true; readonly body: Uint8Array; readonly maxAgeMs: number }
  | {
      readonly ok: false;
      readonly reason: 'upstream_failed' | 'budget_exhausted' | 'client_budget_exhausted';
      /** What the upstream client reported; for the log only. */
      readonly error?: string;
    };

export interface GibsTileServiceOptions {
  readonly client: GibsTileClient;
  readonly clock: Clock;
  /** Bytes of tiles kept in memory; the edge holds the long tail. */
  readonly maxCacheBytes?: number;
  /** Tiles fetched from NASA per window, over all readers. */
  readonly upstreamBudget?: number;
  readonly upstreamWindowMs?: number;
  readonly maxInFlight?: number;
  /** Tiles that may wait for a free slot; past it the answer is `budget_exhausted`. */
  readonly maxQueued?: number;
}

export interface GibsTileService {
  /**
   * The caller has already checked {@link isServedGibsTile}. `admit` is asked only when the
   * tile must be fetched from NASA, so a reader pays for misses and never for a warm tile.
   */
  lookup(tile: GibsTile, admit?: () => boolean): Promise<GibsTileLookup>;
}

export const DEFAULT_GIBS_CACHE_BYTES = 16 * 1024 * 1024;
/** A cold panel is at most 18 tiles, so this is over sixty cold panels an hour. */
export const DEFAULT_GIBS_UPSTREAM_BUDGET = 1_200;
export const DEFAULT_GIBS_UPSTREAM_WINDOW_MS = 3_600_000;
export const DEFAULT_GIBS_MAX_IN_FLIGHT = 24;
/** Six more cold panels: a page draws all its tiles at once and an `<img>` never retries. */
export const DEFAULT_GIBS_MAX_QUEUED = 72;
/** A failure is remembered this long, so an outage costs one request per tile a minute. */
export const GIBS_FAILURE_TTL_MS = 60_000;
/** Failures hold no bytes, so they are bounded by count instead. */
const MAX_FAILURES = 2_000;

/** Memory cache (least recently used, by bytes) + single flight + a global budget. */
export function createGibsTileService(options: GibsTileServiceOptions): GibsTileService {
  const maxCacheBytes = options.maxCacheBytes ?? DEFAULT_GIBS_CACHE_BYTES;
  const budget = options.upstreamBudget ?? DEFAULT_GIBS_UPSTREAM_BUDGET;
  const windowMs = options.upstreamWindowMs ?? DEFAULT_GIBS_UPSTREAM_WINDOW_MS;
  const maxInFlight = options.maxInFlight ?? DEFAULT_GIBS_MAX_IN_FLIGHT;
  const maxQueued = options.maxQueued ?? DEFAULT_GIBS_MAX_QUEUED;
  // Map order is age order: a hit re-inserts its entry at the young end.
  const tiles = new Map<string, { readonly body: Uint8Array; readonly expiresAt: EpochMs }>();
  const failures = new Map<string, EpochMs>();
  /** Fetching or queued, by key. */
  const inFlight = new Map<string, Promise<GibsTileLookup>>();
  const queue: (() => void)[] = [];
  let active = 0;
  let cachedBytes = 0;
  let windowStart = Number.NEGATIVE_INFINITY;
  let spent = 0;

  function drop(key: string): void {
    cachedBytes -= tiles.get(key)?.body.byteLength ?? 0;
    tiles.delete(key);
  }

  function store(key: string, body: Uint8Array, expiresAt: EpochMs): void {
    drop(key);
    if (body.byteLength > maxCacheBytes) return;
    tiles.set(key, { body, expiresAt });
    cachedBytes += body.byteLength;
    for (const oldest of tiles.keys()) {
      if (cachedBytes <= maxCacheBytes) break;
      drop(oldest);
    }
  }

  /** Runs `task` once a slot is free, in arrival order. A freed slot passes to the next. */
  async function withSlot<T>(task: () => Promise<T>): Promise<T> {
    if (active >= maxInFlight) {
      await new Promise<void>((resolve) => queue.push(resolve));
    } else {
      active += 1;
    }
    try {
      return await task();
    } finally {
      const next = queue.shift();
      if (next === undefined) active -= 1;
      else next();
    }
  }

  async function fetchTile(key: string, tile: GibsTile): Promise<GibsTileLookup> {
    const { body, error } = await options.client.fetchTile({
      layer: GIBS_LAYER,
      matrixSet: GIBS_MATRIX_SET,
      zoom: GIBS_ZOOM,
      ...tile,
    });
    const now = options.clock.now();
    if (body === null) {
      if (failures.size >= MAX_FAILURES) failures.clear();
      failures.set(key, now + GIBS_FAILURE_TTL_MS);
      return { ok: false, reason: 'upstream_failed', error };
    }
    const maxAgeMs = gibsTileTtlMs(tile.day, now);
    store(key, body, now + maxAgeMs);
    return { ok: true, body, maxAgeMs };
  }

  return {
    lookup(tile, admit) {
      const key = `${tile.day}/${String(tile.y)}/${String(tile.x)}`;
      const now = options.clock.now();
      const cached = tiles.get(key);
      if (cached !== undefined) {
        if (now < cached.expiresAt) {
          tiles.delete(key);
          tiles.set(key, cached);
          return Promise.resolve({
            ok: true,
            body: cached.body,
            maxAgeMs: cached.expiresAt - now,
          });
        }
        drop(key);
      }
      const failedUntil = failures.get(key);
      if (failedUntil !== undefined) {
        if (now < failedUntil) return Promise.resolve({ ok: false, reason: 'upstream_failed' });
        failures.delete(key);
      }
      const pending = inFlight.get(key);
      if (pending !== undefined) return pending;

      if (now - windowStart >= windowMs) {
        windowStart = now;
        spent = 0;
      }
      if (spent >= budget || (active >= maxInFlight && queue.length >= maxQueued)) {
        return Promise.resolve({ ok: false, reason: 'budget_exhausted' });
      }
      if (admit?.() === false) {
        return Promise.resolve({ ok: false, reason: 'client_budget_exhausted' });
      }
      spent += 1;
      const promise = withSlot(() => fetchTile(key, tile)).finally(() => {
        inFlight.delete(key);
      });
      inFlight.set(key, promise);
      return promise;
    },
  };
}
