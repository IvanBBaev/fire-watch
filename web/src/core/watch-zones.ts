import { ZoneSessionExpired, type ZoneChoice } from './alert-explanation.js';
import type { LatLon } from './search/coordinates.js';

export function zonePreviewEnabled(flag: unknown, origin: string): boolean {
  return flag === true && /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/u.test(origin);
}

export interface ZoneDraft {
  place: LatLon;
  name: string;
  radiusKm: number;
  sensitivity: 'confirmed' | 'likely';
}

const path = '/api/v1/zones';
const validId = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/u;

function options(signal: AbortSignal): RequestInit {
  return {
    signal,
    credentials: 'same-origin',
    mode: 'same-origin',
    redirect: 'error',
    cache: 'no-store',
    referrerPolicy: 'no-referrer',
  };
}

export async function removeZone(id: string, signal: AbortSignal, request: typeof fetch = fetch) {
  if (!validId.test(id)) throw new Error('Invalid zone');
  const response = await request(path + '/' + id, { ...options(signal), method: 'DELETE' });
  if (response.status === 401) throw new ZoneSessionExpired();
  if (response.status !== 204) throw new Error('Zone removal unconfirmed');
}

// Match zone_grid_v1 before transmission. The server independently applies its grid.
function snap(value: number) {
  return (Math.floor(value * 100) + 0.5) / 100;
}

export function zoneCentre(point: LatLon): LatLon {
  return { lat: snap(point.lat), lon: snap(point.lon) };
}

export async function saveZone(
  draft: ZoneDraft,
  signal: AbortSignal,
  request: typeof fetch = fetch,
): Promise<{ zone: ZoneChoice; events: string[] }> {
  const { place, radiusKm, sensitivity } = draft;
  const name = draft.name.trim();
  if (
    !name ||
    name.length > 100 ||
    !Number.isInteger(radiusKm) ||
    radiusKm < 2 ||
    radiusKm > 30 ||
    !Number.isFinite(place.lat) ||
    !Number.isFinite(place.lon) ||
    Math.abs(place.lat) > 90 ||
    Math.abs(place.lon) > 180 ||
    (sensitivity !== 'confirmed' && sensitivity !== 'likely')
  )
    throw new Error('Invalid zone draft');
  const centre = zoneCentre(place);
  const minScore = sensitivity === 'confirmed' ? 0.75 : 0.45;
  const response = await request(path, {
    ...options(signal),
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      name,
      ...centre,
      radius_m: radiusKm * 1000,
      coarsen: true,
      min_score: minScore,
    }),
  });
  if (response.status === 401) throw new ZoneSessionExpired();
  if (response.status !== 201) throw new Error('Zone creation unconfirmed');
  const data: unknown = await response.json();
  if (!record(data) || !record(data['zone']) || !Array.isArray(data['onboarding']))
    throw new Error('Invalid zone response');
  const zone = data['zone'];
  const id = zone['id'];
  // zone_grid_v1 is idempotent on a snapped cell. Check the returned cell, then
  // discard the coordinates even when the write succeeded.
  const stored = zone['centre'];
  if (
    typeof id !== 'string' ||
    !validId.test(id) ||
    zone['name'] !== name ||
    zone['coarsened'] !== true ||
    !record(stored) ||
    stored['lat'] !== centre.lat ||
    stored['lon'] !== centre.lon ||
    zone['min_score'] !== minScore ||
    zone['radius_m'] !== radiusKm * 1000
  )
    throw new Error('Unexpected zone');
  const events = data['onboarding'].map((entry: unknown) => {
    if (
      !record(entry) ||
      typeof entry['event_id'] !== 'string' ||
      !/^fw-\d{4}-[a-z0-9]{5}$/u.test(entry['event_id'])
    )
      throw new Error('Unexpected event');
    return entry['event_id'];
  });
  return { zone: { id, name }, events };
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
