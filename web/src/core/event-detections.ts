import { EVENT_DETECTIONS_SCHEMA_VERSION } from '@fire-watch/contracts';

/**
 * The map, event panel and export must all agree on whose detections these are.
 * Fixtures predate the version and merge fields. A live merge tombstone names
 * the requested event but has no detections to display under that id.
 */
export function isEventDetections(input: unknown, eventId: string): boolean {
  if (typeof input !== 'object' || input === null) return false;
  const body = input as Record<string, unknown>;
  return (
    body['type'] === 'FeatureCollection' &&
    body['event_id'] === eventId &&
    (body['schema_version'] === undefined ||
      body['schema_version'] === EVENT_DETECTIONS_SCHEMA_VERSION) &&
    (body['merged_into'] === undefined || body['merged_into'] === null) &&
    Array.isArray(body['features'])
  );
}

export interface DetectionPosition {
  readonly lon: number;
  readonly lat: number;
}

interface DetectionRow {
  readonly uid: string;
  readonly observedAt: string;
  readonly observedMs: number;
  readonly sourceId: string;
  readonly position: DetectionPosition | null;
  readonly frpMw: number | null;
  readonly scanKm: number | null;
  readonly trackKm: number | null;
}

function pointOf(feature: object): DetectionPosition | null {
  const geometry = (feature as Record<string, unknown>)['geometry'];
  if (typeof geometry !== 'object' || geometry === null) return null;
  const record = geometry as Record<string, unknown>;
  const coordinates = record['coordinates'];
  if (record['type'] !== 'Point' || !Array.isArray(coordinates)) return null;
  const [lon, lat] = coordinates as unknown[];
  if (typeof lon !== 'number' || typeof lat !== 'number') return null;
  if (!Number.isFinite(lon) || !Number.isFinite(lat) || Math.abs(lat) > 90) return null;
  if (Math.abs(lon) > 180) return null;
  return { lon, lat };
}

function positive(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;
}

// A zone-less timestamp would depend on the viewer's device timezone.
const INSTANT =
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})$/u;

function readRow(feature: unknown): DetectionRow | null {
  if (typeof feature !== 'object' || feature === null) return null;
  const properties = (feature as Record<string, unknown>)['properties'];
  if (typeof properties !== 'object' || properties === null) return null;
  const record = properties as Record<string, unknown>;
  const uid = record['uid'];
  const sourceId = record['source_id'];
  const observedAt = record['observed_at'];
  if (typeof uid !== 'string' || !uid.trim() || typeof sourceId !== 'string' || !sourceId.trim())
    return null;
  if (typeof observedAt !== 'string' || !INSTANT.test(observedAt)) return null;
  const observedMs = Date.parse(observedAt);
  if (!Number.isFinite(observedMs)) return null;
  // Date.parse rolls impossible dates into the next month. Compare the local
  // calendar date before applying the offset, which may cross midnight.
  const day = observedAt.slice(0, 10);
  const date = new Date(day);
  if (!Number.isFinite(date.getTime()) || !date.toISOString().startsWith(day)) return null;
  const frp = record['frp_mw'];
  return {
    uid,
    sourceId,
    observedAt,
    observedMs,
    position: pointOf(feature),
    frpMw: frp === 0 ? 0 : positive(frp),
    scanKm: positive(record['scan_km']),
    trackKm: positive(record['track_km']),
  };
}

/** A missing point still leaves sensor and power data for the event panel. */
export function readDetectionRows(input: unknown): DetectionRow[] {
  if (typeof input !== 'object' || input === null) return [];
  const features = (input as Record<string, unknown>)['features'];
  if (!Array.isArray(features)) return [];
  const rows: DetectionRow[] = [];
  for (const feature of features as unknown[]) {
    const row = readRow(feature);
    if (row !== null) rows.push(row);
  }
  return rows;
}
