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
    (body['schema_version'] === undefined || body['schema_version'] === 1) &&
    (body['merged_into'] === undefined || body['merged_into'] === null) &&
    Array.isArray(body['features'])
  );
}
