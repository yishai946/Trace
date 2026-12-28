import { areaSquareMeters, isValidPolygon } from '../geometry';
import type { LngLat } from '../types';
import type { LngLatPolygon } from '../simplify';
import { clipPolygon } from './clip';

const METERS_PER_DEGREE_LAT = 111_195;
/** A snapped area may differ from the original by this share of its ground at most; more means the snap went wrong. */
const MAX_AREA_CHANGE = 0.25;

type Meters = [x: number, y: number];

interface Frame {
  origin: LngLat;
  scale: number;
}

const toMeters = ({ origin, scale }: Frame, [lng, lat]: LngLat): Meters => [
  (lng - origin[0]) * scale,
  (lat - origin[1]) * METERS_PER_DEGREE_LAT,
];
const fromMeters = ({ origin, scale }: Frame, [x, y]: Meters): LngLat => [
  origin[0] + x / scale,
  origin[1] + y / METERS_PER_DEGREE_LAT,
];

/** The point of the segment a-b nearest to p. */
function nearestOnSegment(p: Meters, a: Meters, b: Meters): Meters {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const length2 = dx * dx + dy * dy;
  const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / length2));
  return [a[0] + t * dx, a[1] + t * dy];
}

/** Points along a ring, no further than `step` apart; an edge is cut the same way from either end. */
function densify(ring: readonly Meters[], step: number): Meters[] {
  const out: Meters[] = [];
  for (let i = 0; i < ring.length - 1; i++) {
    const a = ring[i];
    const b = ring[i + 1];
    if (!a || !b) continue;
    const count = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
    for (let k = 0; k < count; k++) out.push([a[0] + ((b[0] - a[0]) * k) / count, a[1] + ((b[1] - a[1]) * k) / count]);
  }
  return out;
}

/** A point within this share of the tolerance of a line moves all the way onto it; beyond that it moves less and less. */
const FULL_PULL = 0.6;

/**
 * Each point that has a line within `tolerance` meters moves toward the nearest point of it, all the way when it is
 * close and less the further it is, so the border bends smoothly where it leaves the road instead of making a spike.
 */
function snapPoints(points: readonly Meters[], lines: readonly Meters[][], tolerance: number): Meters[] {
  return points.map((point) => {
    let best: Meters = point;
    let bestDistance = tolerance;
    for (const line of lines) {
      for (let i = 0; i < line.length - 1; i++) {
        const a = line[i];
        const b = line[i + 1];
        if (!a || !b) continue;
        const near = nearestOnSegment(point, a, b);
        const distance = Math.hypot(near[0] - point[0], near[1] - point[1]);
        if (distance < bestDistance) {
          best = near;
          bestDistance = distance;
        }
      }
    }
    if (best === point) return point;
    const pull = bestDistance <= tolerance * FULL_PULL ? 1 : (tolerance - bestDistance) / (tolerance * (1 - FULL_PULL));
    return [point[0] + (best[0] - point[0]) * pull, point[1] + (best[1] - point[1]) * pull];
  });
}

const close = (points: Meters[]): Meters[] => {
  const first = points[0];
  return first ? [...points, first] : points;
};

/**
 * The area with its border moved onto the nearby roads and streams: the border is cut into short pieces and each piece
 * within `tolerance` meters of a line moves onto it, so a team finds the edge of its area on the ground. The original is
 * returned when the result is not a valid polygon or has lost or gained too much ground.
 */
export function snapToLines(
  polygon: LngLatPolygon,
  lines: readonly LngLat[][],
  { tolerance, step }: { tolerance: number; step: number },
): LngLatPolygon {
  const [first] = polygon.coordinates[0] ?? [];
  if (!first || lines.length === 0) return polygon;
  const frame: Frame = {
    origin: [first[0], first[1]],
    scale: Math.cos((first[1] * Math.PI) / 180) * METERS_PER_DEGREE_LAT,
  };
  const near = lines.map((line) => line.map((p) => toMeters(frame, p)));
  let moved = false;
  const rings = polygon.coordinates.map((ring) => {
    const points = densify(
      ring.map((p): Meters => toMeters(frame, [p[0] ?? 0, p[1] ?? 0])),
      step,
    );
    const snapped = snapPoints(points, near, tolerance);
    moved = moved || snapped.some((p, i) => p !== points[i]);
    return close(dedupe(snapped)).map((m) => fromMeters(frame, m));
  });
  if (!moved) return polygon;
  const snapped: LngLatPolygon = { type: 'Polygon', coordinates: rings };
  const before = areaSquareMeters(polygon);
  const ok =
    rings.every((ring) => ring.length >= 4) &&
    isValidPolygon(snapped) &&
    Math.abs(areaSquareMeters(snapped) - before) <= before * MAX_AREA_CHANGE;
  return ok ? snapped : polygon;
}

/** Drops a point equal to the one before it. */
function dedupe(points: Meters[]): Meters[] {
  return points.filter((p, i) => {
    const prev = points[(i + points.length - 1) % points.length];
    return !prev || prev[0] !== p[0] || prev[1] !== p[1];
  });
}

/**
 * Snaps each area to the lines, one after the other, and keeps each out of the ground the ones before it and `held`
 * hold, so snapping makes no overlap. The biggest piece is kept when a cut splits an area.
 */
export function snapAreas(
  areas: readonly LngLatPolygon[],
  lines: readonly LngLat[][],
  held: readonly LngLatPolygon[],
  options: { tolerance: number; step: number },
): LngLatPolygon[] {
  const taken: LngLatPolygon[] = [...held];
  return areas.map((area) => {
    const snapped = snapToLines(area, lines, options);
    const clear = taken.reduce<LngLatPolygon | null>(
      (rest, other) => (rest ? clipPolygon(rest, other) : null),
      snapped,
    );
    const result = clear ?? area;
    taken.push(result);
    return result;
  });
}
