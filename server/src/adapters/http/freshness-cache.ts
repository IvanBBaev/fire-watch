/** Never round a partial second of remaining freshness up, including on HTTP 304. */
export function freshnessCacheControl(
  maxAgeSeconds: number,
  remainingMs = maxAgeSeconds * 1000,
): string {
  const seconds = Math.max(0, Math.min(maxAgeSeconds, Math.floor(remainingMs / 1000)));
  return `public, max-age=${String(seconds)}, must-revalidate`;
}
