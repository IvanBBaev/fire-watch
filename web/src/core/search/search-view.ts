/** Shorter queries match half the country; the box asks for one more letter instead. */
export const MIN_QUERY_LENGTH = 2;

/**
 * Zoom for flying to a place: a village needs a closer look than the capital. At these
 * levels the settlement fills a phone screen without the fire dots around it vanishing
 * off the edges.
 */
export function zoomForPlace(place: { readonly rank: number }): number {
  if (place.rank === 0) return 11;
  if (place.rank <= 2) return 12;
  return 13;
}

/** Zoom for flying to typed coordinates — about a village's width. */
export const COORDINATE_ZOOM = 12;
