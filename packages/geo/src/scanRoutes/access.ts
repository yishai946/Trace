import { toItm } from '../itm';
import type { LngLat, Polygon } from '../types';
import { cut, stepsOf, type Share } from './partition';
import type { Xy } from './planar';
import { sweep } from './sweep';

/** How much denser the stripes may get so the pairs of stripes split evenly between the searchers. */
const MAX_DENSER = 1.5;

/**
 * The stripes' direction when the polygon has a trail or a road (#670): across the polygon edge nearest it, pointing
 * away from it, so every stripe starts at that edge. Radians from east, counterclockwise; null without access points.
 */
export function accessAngle(polygon: Polygon, accessPoints: readonly LngLat[]): number | null {
  const ring = (polygon.coordinates[0] ?? []).map(([lng = 0, lat = 0]) => toItm([lng, lat]));
  if (accessPoints.length === 0 || ring.length < 4) return null;
  const access = accessPoints.map((p) => toItm(p));
  const a = {
    e: access.reduce((s, p) => s + p.easting, 0) / access.length,
    n: access.reduce((s, p) => s + p.northing, 0) / access.length,
  };
  const corners = ring.slice(0, -1);
  const c = {
    e: corners.reduce((s, p) => s + p.easting, 0) / corners.length,
    n: corners.reduce((s, p) => s + p.northing, 0) / corners.length,
  };
  let best = { distance: Infinity, de: 1, dn: 0, me: 0, mn: 0 };
  ring.slice(1).forEach((q, i) => {
    const p = ring[i] ?? q;
    const de = q.easting - p.easting;
    const dn = q.northing - p.northing;
    const length2 = de * de + dn * dn || 1;
    const t = Math.max(0, Math.min(1, ((a.e - p.easting) * de + (a.n - p.northing) * dn) / length2));
    const distance = Math.hypot(a.e - (p.easting + de * t), a.n - (p.northing + dn * t));
    if (distance < best.distance) {
      best = { distance, de, dn, me: p.easting + de / 2, mn: p.northing + dn / 2 };
    }
  });
  // The edge's normal, turned to point into the polygon.
  const inward = (c.e - best.me) * -best.dn + (c.n - best.mn) * best.de >= 0 ? 1 : -1;
  return Math.atan2(best.de * inward, -best.dn * inward);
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
  const pairs = Math.max(1, Math.ceil(Math.ceil(width / spacing) / 2));
  const even = Math.ceil(pairs / searchers) * searchers;
  return 2 * (even <= pairs * MAX_DENSER && width / (2 * even) >= minSpacing ? even : pairs);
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
  secondsOf: (from: Xy, to: Xy) => number;
  weights: readonly number[];
}): Share[] | null {
  const { rings, lines, secondsOf, weights } = input;
  const pairs = Array.from({ length: Math.ceil(lines.length / 2) }, (_, i) => lines.slice(2 * i, 2 * i + 2));
  if (pairs.length < weights.length) return null;
  const walkOf = (group: readonly number[]) => stepsOf(sweep(rings, group), secondsOf);
  const seconds = pairs.map((pair) => walkOf(pair).reduce((s, step) => s + step.seconds, 0));
  return groupsOf(seconds, weights).map(([start, end]) => {
    const [share] = cut(walkOf(pairs.slice(start, end).flat()), [1]);
    return share ?? { parts: [], seconds: 0, meters: 0, steps: [] };
  });
}
