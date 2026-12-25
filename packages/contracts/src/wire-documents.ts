/**
 * The shapes of the documents the API serves and the web parses (ADR-006).
 *
 * Types only: the server's builders return them and the web's parsers produce them, so a
 * change on one side is a compile error on the other. Validation stays hand-written in
 * each parser, because a parser decides what is honest to draw, not only what is
 * well-formed. Where the web reads less than is served, or narrows a member, it derives
 * its type from the one here instead of restating it.
 */

import type { WindGrid } from './wind-grid.js';
import type {
  EVENT_LIGHTNING_CONTEXT_SCHEMA_VERSION,
  FIRE_OUTLINE_OVERLAY_SCHEMA_VERSION,
  HISTORY_SCHEMA_VERSION,
  LIGHTNING_OVERLAY_SCHEMA_VERSION,
  METEOALARM_OVERLAY_SCHEMA_VERSION,
  PASSES_SCHEMA_VERSION,
  SWATHS_SCHEMA_VERSION,
  WIND_OVERLAY_SCHEMA_VERSION,
} from './wire-versions.js';

/** One verbatim licence string the payload's data is owed to (ADR-003 A1.3). */
export interface WireAttribution {
  readonly id: string;
  readonly source: string;
  readonly text: string;
  readonly href?: string;
}

/** `[lon, lat]`. */
export type WirePosition = readonly [number, number];

export interface WireWindow {
  readonly from: string;
  readonly to: string;
}

// ── Satellite passes: GET /api/v1/passes/:cell ──────────────────────────────

export type PassPlatformId = 'snpp' | 'noaa20' | 'noaa21' | 's3a' | 's3b';
export type PassInstrument = 'viirs' | 'slstr';
export type PassDaylight = 'day' | 'night';
export type ElementsState = 'current' | 'stale' | 'missing';

export interface PassWire {
  readonly aos: string;
  readonly culmination: string;
  readonly los: string;
  readonly max_elevation_deg: number;
  readonly cross_track_km: number;
  readonly in_swath: boolean;
  readonly daylight: PassDaylight;
  /** Forecast total cloud cover at the culmination, whole percent; `null` = no forecast. */
  readonly cloud_forecast_pct: number | null;
}

/** What `cloud_forecast_pct` is, so it can never be read as an observation. */
export interface PassesCloudWire {
  readonly kind: 'forecast';
  readonly provider: 'ecmwf-open-data';
  readonly model: 'ifs';
  readonly param: 'tcc';
  readonly at: 'culmination';
  readonly method: 'linear_in_time';
  /** The model runs behind at least one pass's value, ascending; empty when none had one. */
  readonly runs: readonly string[];
  readonly available_at: string;
  readonly cloud_cover_version: string;
}

export interface PlatformPassesWire {
  readonly id: PassPlatformId;
  /** The detection source this platform feeds. The web does not check it. */
  readonly source: string;
  readonly instrument: PassInstrument;
  readonly swath_km: number;
  readonly elements: ElementsState;
  readonly elements_epoch: string | null;
  readonly elements_age_hours: number | null;
  readonly passes: readonly PassWire[];
}

export interface PassesDocument {
  readonly schema_version: typeof PASSES_SCHEMA_VERSION;
  readonly cell: string;
  readonly point: { readonly lat: number; readonly lon: number };
  /** The bucket instant the window is anchored to. */
  readonly computed_for: string;
  readonly window: WireWindow;
  readonly predicted: true;
  /** Where the orbital elements come from; the web renders the credit from it. */
  readonly elements_provider: 'celestrak';
  /** `null` while no cloud forecast is stored; every pass then has `cloud_forecast_pct: null`. */
  readonly cloud: PassesCloudWire | null;
  readonly platforms: readonly PlatformPassesWire[];
}

// ── Pass swaths: GET /overlays/passes/swaths.json ───────────────────────────

export type SwathKind = 'recent' | 'next';
export type SwathPart = 'swath' | 'track' | 'label';

export interface SwathFeatureProperties {
  readonly platform: PassPlatformId;
  readonly instrument: PassInstrument;
  readonly kind: SwathKind;
  readonly part: SwathPart;
  readonly start: string;
  readonly mid: string;
  readonly end: string;
}

export type SwathGeometry =
  | { readonly type: 'Polygon'; readonly coordinates: readonly (readonly WirePosition[])[] }
  | { readonly type: 'LineString'; readonly coordinates: readonly WirePosition[] }
  | { readonly type: 'Point'; readonly coordinates: WirePosition };

export interface SwathFeature {
  readonly type: 'Feature';
  readonly properties: SwathFeatureProperties;
  readonly geometry: SwathGeometry;
}

export interface SwathPlatformWire {
  readonly id: PassPlatformId;
  readonly instrument: PassInstrument;
  readonly swath_km: number;
  readonly elements: ElementsState;
  readonly elements_epoch: string | null;
}

export interface SwathsDocument {
  readonly type: 'FeatureCollection';
  readonly schema_version: typeof SWATHS_SCHEMA_VERSION;
  readonly computed_for: string;
  readonly window: WireWindow;
  readonly predicted: true;
  readonly elements_provider: 'celestrak';
  /** `[west, south, east, north]` — the box the passes were selected against. */
  readonly bbox: readonly [number, number, number, number];
  readonly platforms: readonly SwathPlatformWire[];
  readonly features: readonly SwathFeature[];
}

// ── Lightning: GET /overlays/lightning/recent.json ──────────────────────────

/** One flash as served: the instant of its first optical event and where it was seen. */
export interface LightningFlashWire {
  readonly t: string;
  readonly lat: number;
  readonly lon: number;
}

export interface LightningOverlayDocument {
  readonly schema_version: typeof LIGHTNING_OVERLAY_SCHEMA_VERSION;
  readonly source: 'eumetsat:mtg-li:lfl';
  readonly covered_from: string;
  readonly covered_through: string;
  readonly available_at: string;
  /** Products merged; with the window it lets a reader see a gap in coverage. */
  readonly products: number;
  readonly retention_hours: number;
  readonly flashes: readonly LightningFlashWire[];
  readonly attribution: readonly WireAttribution[];
}

// ── Event lightning context: GET /api/v1/events/:id/lightning-context ───────

export type EventLightningContextStatus = 'complete' | 'pending' | 'no_data';

export interface EventLightningContextDocument {
  readonly schema_version: typeof EVENT_LIGHTNING_CONTEXT_SCHEMA_VERSION;
  readonly event_id: string;
  readonly status: EventLightningContextStatus;
  readonly radius_km: number;
  readonly window_hours: number;
  readonly window_from: string;
  readonly window_to: string;
  /** Present exactly when `complete`. */
  readonly flash_count?: number;
  /** Present only when at least one flash was counted. */
  readonly nearest_km?: number;
  readonly generated_at: string;
  /** The EUMETSAT credit when a count is shown; empty otherwise. */
  readonly attribution: readonly WireAttribution[];
}

// ── Wind: GET /overlays/wind/latest.json ────────────────────────────────────

export interface WindOverlayDocument {
  readonly schema_version: typeof WIND_OVERLAY_SCHEMA_VERSION;
  readonly provider: 'ecmwf-open-data';
  readonly model: 'ifs';
  readonly run_at: string;
  readonly step_hours: number;
  readonly valid_at: string;
  readonly available_at: string;
  readonly grid: WindGrid;
  /** `rows × cols` values, m/s. */
  readonly speed_ms: readonly number[];
  /** `rows × cols` values, whole degrees 0–359, direction the wind blows *from*. */
  readonly direction_from_deg: readonly number[];
  readonly wind_overlay_version: string;
  readonly attribution: readonly WireAttribution[];
}

// ── Estimated outlines: GET /overlays/outlines/active.json ──────────────────

export interface FireOutlineProperties {
  readonly event_id: string;
  readonly area_ha: number;
  readonly area_low_ha: number;
  readonly area_high_ha: number;
  readonly edge_uncertainty_km: number;
  readonly footprints: number;
  readonly last_detection_at: string;
}

export interface FireOutlineFeature {
  readonly type: 'Feature';
  readonly id: string;
  readonly geometry: {
    readonly type: 'MultiPolygon';
    readonly coordinates: readonly (readonly (readonly WirePosition[])[])[];
  };
  readonly properties: FireOutlineProperties;
}

export interface FireOutlineOverlayDocument {
  readonly type: 'FeatureCollection';
  readonly schema_version: typeof FIRE_OUTLINE_OVERLAY_SCHEMA_VERSION;
  /** "estimated" — the body never claims to be a perimeter. */
  readonly kind: 'estimated_outline';
  readonly params_version: string;
  /** When the outline pass that confirmed these outlines completed. */
  readonly computed_at: string;
  readonly truncated: boolean;
  readonly features: readonly FireOutlineFeature[];
  readonly attribution: readonly WireAttribution[];
}

// ── Playback: GET /api/v1/history ───────────────────────────────────────────

/** The ranges a reader can ask for, shortest first. */
export const HISTORY_RANGES = ['24h', '3d', '7d'] as const;
export type HistoryRange = (typeof HISTORY_RANGES)[number];

/** The columnar detections: index `i` across every array is one detection. */
export interface HistoryColumns {
  /** Minutes from `window_from`, ascending. */
  readonly t: readonly number[];
  readonly lon: readonly number[];
  readonly lat: readonly number[];
  /** Fire radiative power in MW to one decimal, `null` where the product has none. */
  readonly frp: readonly (number | null)[];
  /** Index into `sources`. */
  readonly s: readonly number[];
  /** Index into `events`, or `-1` when no live event holds the detection. */
  readonly e: readonly number[];
}

export interface HistoryDocument {
  readonly schema_version: typeof HISTORY_SCHEMA_VERSION;
  readonly range: HistoryRange;
  readonly window_from: string;
  readonly window_to: string;
  /** The window's end: the body depends on nothing later. */
  readonly generated_at: string;
  /** True when older detections were left out to keep the body bounded. */
  readonly truncated: boolean;
  readonly count: number;
  /** Registry source ids, sorted. */
  readonly sources: readonly string[];
  /** Live event public ids, sorted. */
  readonly events: readonly string[];
  readonly detections: HistoryColumns;
  readonly attribution: readonly WireAttribution[];
}

// ── Official warnings: GET /overlays/meteoalarm/warnings.json ───────────────

export type WarningKind = 'forest-fire' | 'high-temperature';

/** MeteoAlarm's awareness levels kept: 2 yellow, 3 orange, 4 red (1 green is dropped). */
export type WarningLevel = 2 | 3 | 4;

export interface MeteoalarmCountryState {
  readonly country: string;
  /** When this country's feed was last read successfully; `null` if never in this process. */
  readonly checked_at: string | null;
  /** Whether the last attempt succeeded. A failed country keeps its last-known warnings. */
  readonly ok: boolean;
}

export interface MeteoalarmWarning {
  /** MeteoAlarm's Atom entry id — stable across cycles. */
  readonly id: string;
  readonly country: string;
  readonly region: string;
  readonly emma_id: string | null;
  readonly kind: WarningKind;
  readonly level: WarningLevel;
  /** The issuer's event name as MeteoAlarm relays it (e.g. "Moderate forest-fire warning"). */
  readonly event: string | null;
  readonly headline: string | null;
  readonly onset: string | null;
  readonly expires: string;
  readonly sent: string | null;
  /** MeteoAlarm's page for the region — the official source link. */
  readonly source_url: string | null;
  /** The issuing national service's page, from the CAP `<web>`. */
  readonly issuer_url: string | null;
  /** True when the kind came from the CAP alert itself, false when from the Atom title. */
  readonly cap_confirmed: boolean;
}

export interface MeteoalarmOverlayDocument {
  readonly schema_version: typeof METEOALARM_OVERLAY_SCHEMA_VERSION;
  readonly generated_at: string;
  readonly countries: readonly MeteoalarmCountryState[];
  readonly warnings: readonly MeteoalarmWarning[];
  readonly attribution: readonly WireAttribution[];
}
