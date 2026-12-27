import { isValidPolygon } from '../geometry';
import type { LngLat } from '../types';

/** A polygon whose points are all longitude and latitude pairs. */
export interface LngLatPolygon {
  type: 'Polygon';
  coordinates: LngLat[][];
}

const METERS_PER_DEGREE = 111_320;

/** Distance in meters from `point` to the segment `a`-`b`, on a plane flattened around the ring (x scaled by cos lat). */
function segmentDistance(point: LngLat, a: LngLat, b: LngLat, cosLat: number): number {
  const [px, py] = [(point[0] - a[0]) * cosLat, point[1] - a[1]];
  const [dx, dy] = [(b[0] - a[0]) * cosLat, b[1] - a[1]];
  const lengthSquared = dx * dx + dy * dy;
  const t = lengthSquared === 0 ? 0 : Math.max(0, Math.min(1, (px * dx + py * dy) / lengthSquared));
  return Math.hypot(px - t * dx, py - t * dy) * METERS_PER_DEGREE;
}

/** Douglas-Peucker over an open run of points: keeps the ends and every point farther than the tolerance. */
function simplifyRun(points: readonly LngLat[], tolerance: number, cosLat: number): LngLat[] {
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last || points.length < 3) return [...points];
  let farthest = 0;
  let index = 0;
  for (let i = 1; i < points.length - 1; i++) {
    const point = points[i];
    const distance = point ? segmentDistance(point, first, last, cosLat) : 0;
    if (distance > farthest) [farthest, index] = [distance, i];
  }
  if (farthest <= tolerance) return [first, last];
  const left = simplifyRun(points.slice(0, index + 1), tolerance, cosLat);
  return [...left.slice(0, -1), ...simplifyRun(points.slice(index), tolerance, cosLat)];
}

/** A closed ring with fewer points, none of its outline moved by more than `toleranceMeters`. */
export function simplifyRing(ring: readonly LngLat[], toleranceMeters: number): LngLat[] {
  const first = ring[0];
  if (!first || ring.length < 5) return [...ring];
  const cosLat = Math.cos((first[1] * Math.PI) / 180);
  const simplified = simplifyRun(ring, toleranceMeters, cosLat);
  return simplified.length >= 4 ? simplified : [...ring];
}

/** What a search area may be made of beyond its outer ring. */
export interface PolygonOptions {
  /** Rings of the holes the area leaves out. */
  holes?: readonly (readonly LngLat[])[];
  /** Refuses a simplified area that is not good enough (for example one that cuts off part of what it must hold). */
  accept?: (polygon: LngLatPolygon) => boolean;
}

/**
 * A search area from a closed ring (and the rings of its holes), with as few points as stays valid (no crossing) and
 * accepted: simplified by the tolerance, and by half of it again each time that fails, until the rings themselves are
 * used. Null when even that is not valid.
 */
export function simplifiedPolygon(
  ring: readonly LngLat[],
  toleranceMeters: number,
  { holes = [], accept = () => true }: PolygonOptions = {},
): LngLatPolygon | null {
  for (let tolerance = toleranceMeters; tolerance > 0.5; tolerance /= 2) {
    const polygon: LngLatPolygon = {
      type: 'Polygon',
      coordinates: [simplifyRing(ring, tolerance), ...holes.map((hole) => simplifyRing(hole, tolerance))],
    };
    if (isValidPolygon(polygon) && accept(polygon)) return polygon;
  }
  const whole: LngLatPolygon = { type: 'Polygon', coordinates: [[...ring], ...holes.map((hole) => [...hole])] };
  return isValidPolygon(whole) ? whole : null;
}

/** The signed area of a ring in square degrees: positive when it runs counterclockwise. */
export function ringOrientation(ring: readonly LngLat[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) {
    const [a, b] = [ring[i], ring[i + 1]];
    if (a && b) sum += a[0] * b[1] - b[0] * a[1];
  }
  return sum / 2;
}
