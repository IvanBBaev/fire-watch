import { describe, expect, it } from 'vitest';
import { distanceKm } from './geo/bearing.js';
import { createGazetteer } from './search/gazetteer.js';
import { zoneCentre } from './watch-zones.js';
import { pinAt, zoneMap } from './zone-map.js';

const centre = zoneCentre({ lat: 42.698, lon: 23.324 });
const { places } = createGazetteer({
  v: 1,
  source: 'test',
  scale: 1000,
  places: [
    ['East', 42695, 23425, 0, 4],
    ['North', 42705, 23325, 0, 4],
    ['Far', 44000, 24000, 0, 4],
  ],
});
describe('local zone preview projection', () => {
  it('plots nearby settlements north up, ordered by proximity, at the correct ground radius', () => {
    const { points } = zoneMap(centre, 10, places);
    expect(points.map((point) => point.direction)).toEqual(['N', 'E']);
    expect(points[0]?.y).toBeLessThan(0);
    expect(points[1]?.x).toBeGreaterThan(0);
    for (const point of points) {
      expect(Math.hypot(point.x, point.y)).toBeCloseTo(distanceKm(centre, point.place), 8);
      expect(pinAt(centre, point.x, point.y)).toEqual(zoneCentre(point.place));
    }
  });
  it('keeps the radius in frame and a click within one grid cell of its target', () => {
    for (const radius of [2, 10, 12, 13, 30]) {
      expect(zoneMap(centre, radius, places).half).toBeGreaterThan(radius);
      for (const [x, y] of [
        [radius, 0],
        [0, radius],
        [-radius, 0],
        [0, -radius],
      ] as const) {
        const moved = pinAt(centre, x, y);
        expect(moved).toEqual(zoneCentre(moved));
        expect(Math.abs(distanceKm(centre, moved) - radius)).toBeLessThan(0.71);
      }
    }
    expect(pinAt(centre, 0, 0)).toEqual(centre);
  });
});
