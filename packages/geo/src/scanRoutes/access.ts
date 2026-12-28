import { toItm } from '../itm';
import type { LngLat, Polygon } from '../types';
import { cut, stepsOf, type Share } from './partition';
import { distance, type Xy } from './planar';
import { openIntervals, sweep, type Blocked } from './sweep';

/** How much denser the stripes may get so the pairs of stripes split evenly between the searchers. */
const MAX_DENSER = 1.5;
/** How far from an access point a stripe may start and still count as starting at the trail. Meters. */
const ENTRY_REACH_METERS = 30;

interface Point {
  easting: number;
  northing: number;
}

/** The distance from a point to the segment p–q, meters. */
function toSegment(a: Point, p: Point, q: Point): number {
  const de = q.easting - p.easting;
  const dn = q.northing - p.northing;
  const length2 = de * de + dn * dn || 1;
  const t = Math.max(0, Math.min(1, ((a.easting - p.easting) * de + (a.northing - p.northing) * dn) / length2));
  return Math.hypot(a.easting - (p.easting + de * t), a.northing - (p.northing + dn * t));
}

/** The edge (index of its first corner) most access points lie nearest; a tie goes to the edge nearer them. */
function accessEdge(ring: readonly Point[], access: readonly Point[]): number {
  const votes = new Map<number, { count: number; distance: number }>();
  for (const a of access) {
    let nearest = { edge: 0, distance: Infinity };
    for (let i = 0; i + 1 < ring.length; i += 1) {
      const p = ring[i];
      const q = ring[i + 1];
      if (!p || !q) continue;
      const distance = toSegment(a, p, q);
      if (distance < nearest.distance) nearest = { edge: i, distance };
    }
    const vote = votes.get(nearest.edge) ?? { count: 0, distance: 0 };
    votes.set(nearest.edge, { count: vote.count + 1, distance: vote.distance + nearest.distance });
  }
  let best = { edge: 0, count: -1, distance: Infinity };
  for (const [edge, vote] of votes) {
    if (vote.count > best.count || (vote.count === best.count && vote.distance < best.distance)) {
      best = { edge, ...vote };
    }
  }
  return best.edge;
}

/**
 * The stripes' direction when the polygon has a trail or a road (#670): across the one polygon edge most of the
 * access points lie nearest, pointing away from it, so every stripe starts at that edge. Picking one edge, not the
 * average of the points, keeps trails along two opposite sides from pointing at a third side between them. Radians
 * from east, counterclockwise; null without access points.
 */
export function accessAngle(polygon: Polygon, accessPoints: readonly LngLat[]): number | null {
  const ring = (polygon.coordinates[0] ?? []).map(([lng = 0, lat = 0]) => toItm([lng, lat]));
  if (accessPoints.length === 0 || ring.length < 4) return null;
  const edge = accessEdge(
    ring,
    accessPoints.map((p) => toItm(p)),
  );
  const p = ring[edge] ?? { easting: 0, northing: 0 };
  const q = ring[edge + 1] ?? p;
  const de = q.easting - p.easting;
  const dn = q.northing - p.northing;
  const corners = ring.slice(0, -1);
  const ce = corners.reduce((s, c) => s + c.easting, 0) / corners.length;
  const cn = corners.reduce((s, c) => s + c.northing, 0) / corners.length;
  // The edge's normal, turned to point into the polygon.
  const inward = (ce - (p.easting + de / 2)) * -dn + (cn - (p.northing + dn / 2)) * de >= 0 ? 1 : -1;
  return Math.atan2(de * inward, -dn * inward);
}

/**
 * How many stripes to lay: an even count, raised so the pairs split evenly when that costs little and keeps the
 * stripes at least `minSpacing` apart.
 */
export function accessStripeCount(input: {
  width: number;
  spacing: number;
  searchers: number;
  minSpacing?: number;
}): number {
  const { width, spacing, searchers, minSpacing = 0 } = input;
  const count = Math.max(1, Math.ceil(width / spacing));
  const pairs = Math.ceil(count / 2);
  const even = Math.ceil(pairs / searchers) * searchers;
  if (even <= pairs * MAX_DENSER && width / (2 * even) >= minSpacing) return 2 * even;
  // Rounding up to an even count must not pass the narrowest spacing either: then an odd count, and the last pair is
  // a single stripe.
  return width / (2 * pairs) >= minSpacing ? 2 * pairs : count;
}

/** Splits consecutive items into groups whose totals follow the weights; each group gets at least one item. */
export function groupsOf(seconds: readonly number[], weights: readonly number[]): [number, number][] {
  const cumulative = seconds.reduce<number[]>((sums, s) => [...sums, (sums.at(-1) ?? 0) + s], [0]);
  const total = cumulative.at(-1) ?? 0;
  const weightSum = weights.reduce((s, w) => s + w, 0);
  const groups: [number, number][] = [];
  let start = 0;
  let target = 0;
  weights.forEach((weight, i) => {
    target += (total * weight) / weightSum;
    const left = weights.length - i - 1;
    let end = seconds.length - left;
    if (left > 0) {
      end = start + 1;
      for (let k = start + 1; k <= seconds.length - left; k += 1) {
        if (Math.abs((cumulative[k] ?? 0) - target) < Math.abs((cumulative[end] ?? 0) - target)) end = k;
      }
    }
    groups.push([start, end]);
    start = end;
  });
  return groups;
}

/**
 * One share per searcher from stripes walked in pairs, out from the trail's edge and back to it (#670), so every
 * route starts and ends near the trail. Consecutive pairs go to one searcher, balanced by walking time and weight.
 * Null when there are fewer pairs than searchers: the walk is then cut as without a trail.
 */
export function accessShares(input: {
  rings: readonly Xy[][];
  lines: readonly number[];
  entries: readonly Xy[];
  secondsOf: (from: Xy, to: Xy) => number;
  weights: readonly number[];
  blocked?: Blocked;
}): Share[] | null {
  const { rings, lines, entries, secondsOf, weights, blocked } = input;
  if (!lines.every((y) => startsAtEntry({ rings, y, entries, blocked }))) return null;
  const pairs = Array.from({ length: Math.ceil(lines.length / 2) }, (_, i) => lines.slice(2 * i, 2 * i + 2));
  if (pairs.length < weights.length) return null;
  const walkOf = (group: readonly number[]) => stepsOf(sweep(rings, group, blocked), secondsOf);
  const seconds = pairs.map((pair) => walkOf(pair).reduce((s, step) => s + step.seconds, 0));
  return groupsOf(seconds, weights).map(([start, end]) => {
    const [share] = cut(walkOf(pairs.slice(start, end).flat()), [1]);
    return share ?? { parts: [], seconds: 0, meters: 0, steps: [] };
  });
}

/**
 * Whether the stripe at `y` is one straight crossing that starts near an access point. A polygon wider away from the
 * trail than along it has stripes that start on another side; walking them in pairs would not bring those routes back
 * to the trail, so such a polygon is cut as without one.
 */
function startsAtEntry(input: {
  rings: readonly Xy[][];
  y: number;
  entries: readonly Xy[];
  blocked?: Blocked;
}): boolean {
  const { rings, y, entries, blocked } = input;
  const intervals = openIntervals(rings, y, blocked);
  const start = intervals[0];
  if (intervals.length !== 1 || !start) return false;
  return entries.some((entry) => distance(entry, { x: start[0], y }) <= ENTRY_REACH_METERS);
}
