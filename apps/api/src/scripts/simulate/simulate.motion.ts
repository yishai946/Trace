import { isInsidePolygon, type LngLat } from '@trace/geo';
import type { PolygonGeometry } from '@trace/schemas';

/** About 20 m, a walking searcher's progress between two samples. */
const STEP_DEGREES = 0.0002;
const ATTEMPTS = 50;

function bounds(polygon: PolygonGeometry) {
  const ring = polygon.coordinates[0] ?? [];
  const lngs = ring.map(([lng]) => lng);
  const lats = ring.map(([, lat]) => lat);
  return { west: Math.min(...lngs), east: Math.max(...lngs), south: Math.min(...lats), north: Math.max(...lats) };
}

/** The next step of a random walk that stays in the polygon; enters it first when `from` is outside. */
export function stepInside(from: LngLat | null, polygon: PolygonGeometry, random = Math.random): LngLat {
  const { west, east, south, north } = bounds(polygon);
  const inside = from !== null && isInsidePolygon(from, polygon);
  for (let i = 0; i < ATTEMPTS; i++) {
    const next: LngLat = inside
      ? [from[0] + (random() - 0.5) * 2 * STEP_DEGREES, from[1] + (random() - 0.5) * 2 * STEP_DEGREES]
      : [west + random() * (east - west), south + random() * (north - south)];
    if (isInsidePolygon(next, polygon)) return next;
  }
  // A very thin polygon: a vertex is on its border, which is as far in as we can get.
  return inside ? from : (polygon.coordinates[0]?.[0] ?? [west, south]);
}

/** A point clearly east of the polygon, further on every step. */
export function stepOutside(step: number, polygon: PolygonGeometry): LngLat {
  const { east, south, north } = bounds(polygon);
  return [east + STEP_DEGREES * 5 * (step + 1), (south + north) / 2];
}
