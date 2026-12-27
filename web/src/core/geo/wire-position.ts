import type { WirePosition } from '@fire-watch/contracts';

/** A numeric longitude and latitude on the Earth. */
export function isPosition(value: unknown): value is WirePosition {
  if (!Array.isArray(value) || value.length !== 2) return false;
  const lon: unknown = value[0];
  const lat: unknown = value[1];
  return (
    typeof lon === 'number' &&
    Math.abs(lon) <= 180 &&
    typeof lat === 'number' &&
    Math.abs(lat) <= 90
  );
}

/** A closed ring of at least four positions. */
export function isRing(value: unknown): value is readonly WirePosition[] {
  if (!Array.isArray(value) || value.length < 4) return false;
  const first: unknown = value[0];
  const last: unknown = value[value.length - 1];
  return (
    isPosition(first) &&
    isPosition(last) &&
    first[0] === last[0] &&
    first[1] === last[1] &&
    value.every(isPosition)
  );
}
