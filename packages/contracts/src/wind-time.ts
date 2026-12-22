import { utcDayStartMs } from './utc-day.js';

const UTC_TIME = /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?Z$/u;

function instantMs(value: unknown): number | null {
  if (typeof value !== 'string' || !UTC_TIME.test(value)) return null;
  if (utcDayStartMs(value.slice(0, 10)) === null) return null;
  return Date.parse(value);
}

/** A forecast can become available after its first valid hour, but never before its run. */
export function windRunMs(runAt: unknown, availableAt: unknown): number | null {
  const run = instantMs(runAt);
  const available = instantMs(availableAt);
  return run !== null && available !== null && available >= run ? run : null;
}

/** The route selects the nearest forecast by valid time, so it must match the model lead. */
export function matchesWindStep(runMs: number, hours: unknown, validAt: unknown): boolean {
  return (
    typeof hours === 'number' &&
    Number.isSafeInteger(hours) &&
    hours >= 0 &&
    instantMs(validAt) === runMs + hours * 3_600_000
  );
}
