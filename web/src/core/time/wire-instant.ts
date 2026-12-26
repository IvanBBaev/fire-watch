// Date.parse alone accepts local times and rolls some impossible dates forward.
const WIRE_INSTANT =
  /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/u;

/** A feed timestamp must identify the same instant in every browser time zone. */
export function parseInstant(raw: string): number | null {
  if (!WIRE_INSTANT.test(raw)) return null;
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return null;
  const day = raw.slice(0, 10);
  return new Date(day).toISOString().startsWith(day) ? ms : null;
}

export function isInstant(value: unknown): value is string {
  return typeof value === 'string' && parseInstant(value) !== null;
}
