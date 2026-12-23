/** Geometry for the region filter, loaded only when an oblast is chosen. */
import { OBLAST_COUNT, oblastIso, parseOblast } from './oblasts.js';

/** `{v, source, scale, regions: [iso, flatRings[]][]}`, rings delta-coded at `scale`. */
export interface RegionsAsset {
  readonly v: 1;
  readonly source: string;
  readonly scale: number;
  readonly regions: readonly (readonly [string, readonly (readonly number[])[]])[];
}

function validRing(raw: unknown, scale: number): boolean {
  if (!Array.isArray(raw) || raw.length < 8 || raw.length % 2 !== 0) return false;
  const flat: readonly unknown[] = raw;
  let x = 0;
  let y = 0;
  let twiceArea = 0;
  for (let i = 0; i < flat.length; i += 2) {
    const dx = flat[i];
    const dy = flat[i + 1];
    if (
      typeof dx !== 'number' ||
      typeof dy !== 'number' ||
      !Number.isSafeInteger(dx) ||
      !Number.isSafeInteger(dy)
    )
      return false;
    twiceArea += x * dy - y * dx;
    x += dx;
    y += dy;
    if (
      !Number.isSafeInteger(x) ||
      !Number.isSafeInteger(y) ||
      Math.abs(x) > 180 * scale ||
      Math.abs(y) > 90 * scale
    )
      return false;
  }
  return x === flat[0] && y === flat[1] && twiceArea !== 0;
}

/** A partial index would silently hide events in any missing oblast. */
export function isRegionsAsset(value: unknown): value is RegionsAsset {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Record<string, unknown>;
  const scale = v['scale'];
  const regions = v['regions'];
  if (
    v['v'] !== 1 ||
    typeof v['source'] !== 'string' ||
    !v['source'].trim() ||
    typeof scale !== 'number' ||
    !Number.isSafeInteger(scale) ||
    scale <= 0 ||
    !Array.isArray(regions) ||
    regions.length !== OBLAST_COUNT
  )
    return false;
  const expected = new Set(Array.from({ length: OBLAST_COUNT }, (_, i) => oblastIso(i + 1)));
  for (const row of regions as unknown[]) {
    if (!Array.isArray(row) || row.length !== 2) return false;
    const [iso, rings] = row as unknown[];
    if (typeof iso !== 'string' || !expected.delete(iso)) return false;
    if (!Array.isArray(rings) || !rings.length) return false;
    for (const ring of rings) if (!validRing(ring, scale)) return false;
  }
  return true;
}

type Ring = readonly (readonly [number, number])[];

interface IndexedOblast {
  readonly number: number;
  readonly outer: Ring;
  readonly holes: readonly Ring[];
  readonly minLon: number;
  readonly maxLon: number;
  readonly minLat: number;
  readonly maxLat: number;
}

export interface OblastIndex {
  /** The ISO numbers the asset actually carries, ascending. */
  readonly numbers: readonly number[];
  /**
   * The oblast containing the point, or the nearest one within `toleranceKm` of its
   * boundary (the 1:10M generalisation cuts corners, and a fire on a border river must
   * not vanish from both sides), else `null` — outside Bulgaria.
   */
  readonly regionAt: (lon: number, lat: number) => number | null;
}

/** Same tolerance the build uses to file settlements. */
export const BOUNDARY_TOLERANCE_KM = 2;

function decodeRing(flat: readonly number[], scale: number): Ring {
  const ring: [number, number][] = [];
  let x = 0;
  let y = 0;
  for (let i = 0; i + 1 < flat.length; i += 2) {
    x += flat[i] as number;
    y += flat[i + 1] as number;
    ring.push([x / scale, y / scale]);
  }
  return ring;
}

function pointInRing(lon: number, lat: number, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i] as readonly [number, number];
    const [xj, yj] = ring[j] as readonly [number, number];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function distanceToRingSq(lon: number, lat: number, ring: Ring): number {
  const k = Math.cos((lat * Math.PI) / 180);
  let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x1, y1] = ring[j] as readonly [number, number];
    const [x2, y2] = ring[i] as readonly [number, number];
    const ax = (x1 - lon) * k;
    const ay = y1 - lat;
    const dx = (x2 - lon) * k - ax;
    const dy = y2 - lat - ay;
    const len = dx * dx + dy * dy;
    const t = len === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / len));
    const px = ax + t * dx;
    const py = ay + t * dy;
    best = Math.min(best, px * px + py * py);
  }
  return best;
}

export function createOblastIndex(
  asset: RegionsAsset,
  toleranceKm = BOUNDARY_TOLERANCE_KM,
): OblastIndex {
  const toleranceDeg = toleranceKm / 111.2;
  const oblasts: IndexedOblast[] = [];
  for (const [iso, flatRings] of asset.regions) {
    const number = parseOblast(/^BG-(\d{2})$/.exec(iso)?.[1]);
    if (number === null) continue;
    const [outer, ...holes] = flatRings.map((flat) => decodeRing(flat, asset.scale));
    if (outer === undefined || outer.length < 3) continue;
    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const [lon, lat] of outer) {
      minLon = Math.min(minLon, lon);
      maxLon = Math.max(maxLon, lon);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    }
    oblasts.push({ number, outer, holes, minLon, maxLon, minLat, maxLat });
  }
  oblasts.sort((a, b) => a.number - b.number);
  const cache = new Map<string, number | null>();

  return {
    numbers: oblasts.map((o) => o.number),
    regionAt(lon, lat) {
      // Events do not move; the same point is asked about on every filter change.
      const key = `${lon},${lat}`;
      const cached = cache.get(key);
      if (cached !== undefined) return cached;
      let nearest: number | null = null;
      let nearestSq = toleranceDeg * toleranceDeg;
      let found: number | null = null;
      for (const o of oblasts) {
        const inBox = lon >= o.minLon && lon <= o.maxLon && lat >= o.minLat && lat <= o.maxLat;
        if (
          inBox &&
          pointInRing(lon, lat, o.outer) &&
          !o.holes.some((hole) => pointInRing(lon, lat, hole))
        ) {
          found = o.number;
          break;
        }
        // Only oblasts whose box is within the tolerance can be the nearest boundary.
        const pad = toleranceDeg * 1.5;
        if (
          lon >= o.minLon - pad &&
          lon <= o.maxLon + pad &&
          lat >= o.minLat - pad &&
          lat <= o.maxLat + pad
        ) {
          const d = distanceToRingSq(lon, lat, o.outer);
          // Match regionOf in the geodata build: the first ISO code wins ties.
          // The first candidate can still sit exactly on the tolerance limit.
          if (d < nearestSq || (d === nearestSq && nearest === null)) {
            nearestSq = d;
            nearest = o.number;
          }
        }
      }
      const result = found ?? nearest;
      if (cache.size > 10_000) cache.clear();
      cache.set(key, result);
      return result;
    },
  };
}
