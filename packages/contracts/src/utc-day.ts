/** Parse a YYYY-MM-DD calendar day without rolling impossible dates into the next month. */
export function utcDayStartMs(value: unknown): number | null {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return null;
  const start = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(start) && new Date(start).toISOString().slice(0, 10) === value
    ? start
    : null;
}
