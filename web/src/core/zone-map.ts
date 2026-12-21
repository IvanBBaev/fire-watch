import { compassPoint, distanceKm, initialBearingDegrees } from './geo/bearing.js';
import type { LatLon } from './search/coordinates.js';
import type { Place } from './search/gazetteer.js';
import { zoneCentre } from './watch-zones.js';

// North-up azimuthal equidistant view. A circle about the pin has the same
// ground radius in every direction. All drawing units are kilometres.
export function zoneMap(centre: LatLon, radiusKm: number, places: readonly Place[]) {
  const half = radiusKm + 6;
  const points = [];
  for (const place of places) {
    if (Math.abs(place.lat - centre.lat) > 0.5 || Math.abs(place.lon - centre.lon) > 0.7) continue;
    const distance = distanceKm(centre, place);
    const bearing = initialBearingDegrees(centre, place);
    const angle = (bearing * Math.PI) / 180;
    const x = distance * Math.sin(angle);
    const y = -distance * Math.cos(angle);
    if (Math.max(Math.abs(x), Math.abs(y)) > half * 0.97) continue;
    points.push({ x, y, place, distance, direction: compassPoint(bearing) });
  }
  points.sort((a, b) => a.distance - b.distance);
  return { half, points };
}

// Inverse of the view above. A click changes the draft only. Snap immediately
// so the preview and the submitted centre agree, including after several moves.
export function pinAt(centre: LatLon, x: number, y: number): LatLon {
  const phi = (centre.lat * Math.PI) / 180;
  const angle = Math.atan2(x, -y);
  const arc = Math.hypot(x, y) / 6371.0088;
  const lat = Math.asin(
    Math.sin(phi) * Math.cos(arc) + Math.cos(phi) * Math.sin(arc) * Math.cos(angle),
  );
  const delta = Math.atan2(
    Math.sin(angle) * Math.sin(arc) * Math.cos(phi),
    Math.cos(arc) - Math.sin(phi) * Math.sin(lat),
  );
  return zoneCentre({ lat: (lat * 180) / Math.PI, lon: centre.lon + (delta * 180) / Math.PI });
}
