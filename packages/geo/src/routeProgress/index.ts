import { toItm } from '../itm';
import type { LngLat } from '../types';

/** How finely a route is checked against the walk, meters. */
const STEP_METERS = 5;

interface Local {
  e: number;
  n: number;
}

const local = (point: LngLat): Local => {
  const { easting, northing } = toItm(point);
  return { e: easting, n: northing };
};

/** The walked points in square cells as wide as the radius, so each route point checks only the cells around it. */
function bucketsOf(points: readonly LngLat[], cell: number): Map<string, Local[]> {
  const buckets = new Map<string, Local[]>();
  for (const point of points) {
    const p = local(point);
    const key = `${Math.floor(p.e / cell)}:${Math.floor(p.n / cell)}`;
    const bucket = buckets.get(key);
    if (bucket) bucket.push(p);
    else buckets.set(key, [p]);
  }
  return buckets;
}

function walkedNear(buckets: Map<string, Local[]>, cell: number, p: Local, radius: number): boolean {
  const ce = Math.floor(p.e / cell);
  const cn = Math.floor(p.n / cell);
  for (let de = -1; de <= 1; de += 1) {
    for (let dn = -1; dn <= 1; dn += 1) {
      const near = buckets.get(`${ce + de}:${cn + dn}`) ?? [];
      if (near.some((q) => Math.hypot(q.e - p.e, q.n - p.n) <= radius)) return true;
    }
  }
  return false;
}

/** The line with a point every few meters, so a long straight stripe is judged along its length. */
function densify(line: readonly LngLat[]): LngLat[] {
  const out: LngLat[] = [];
  line.forEach((point, i) => {
    const next = line[i + 1];
    out.push(point);
    if (!next) return;
    const a = local(point);
    const b = local(next);
    const steps = Math.floor(Math.hypot(b.e - a.e, b.n - a.n) / STEP_METERS);
    for (let s = 1; s < steps; s += 1) {
      const t = s / steps;
      out.push([point[0] + (next[0] - point[0]) * t, point[1] + (next[1] - point[1]) * t]);
    }
  });
  return out;
}

/** Consecutive points with the same flag as lines; the point where the flag changes ends one run and starts the next. */
function runsOf(points: readonly LngLat[], flags: readonly boolean[]) {
  const done: LngLat[][] = [];
  const remaining: LngLat[][] = [];
  let run: LngLat[] = [];
  points.forEach((point, i) => {
    run.push(point);
    const last = i === points.length - 1;
    if (!last && flags[i + 1] === flags[i]) return;
    if (run.length > 1 || last) (flags[i] ? done : remaining).push(run);
    run = [point];
  });
  return { done: done.filter((r) => r.length > 1), remaining: remaining.filter((r) => r.length > 1) };
}

/**
 * Which part of a scan route the searcher already walked (#606): a point of the route counts as walked when a fix of
 * theirs lies within `radiusMeters` of it. Returns the walked and the remaining parts as lines, and the walked share
 * of the route, 0 to 1. Pure: the fixes come from the phone.
 */
export function routeProgress(
  lines: readonly LngLat[][],
  walked: readonly LngLat[],
  radiusMeters: number,
): { done: LngLat[][]; remaining: LngLat[][]; doneShare: number } {
  const buckets = bucketsOf(walked, radiusMeters);
  const done: LngLat[][] = [];
  const remaining: LngLat[][] = [];
  let total = 0;
  let walkedCount = 0;
  for (const line of lines) {
    const points = densify(line);
    const flags = points.map((point) => walkedNear(buckets, radiusMeters, local(point), radiusMeters));
    total += points.length;
    walkedCount += flags.filter(Boolean).length;
    const runs = runsOf(points, flags);
    done.push(...runs.done);
    remaining.push(...runs.remaining);
  }
  return { done, remaining, doneShare: total ? walkedCount / total : 0 };
}

/** The distance from a point to the nearest part of a route, meters; Infinity for a route with no lines. */
export function distanceToRouteMeters(point: LngLat, lines: readonly LngLat[][]): number {
  const p = local(point);
  let best = Infinity;
  for (const line of lines) {
    const xs = line.map(local);
    xs.forEach((a, i) => {
      const b = xs[i + 1] ?? a;
      const de = b.e - a.e;
      const dn = b.n - a.n;
      const length2 = de * de + dn * dn;
      const t = length2 ? Math.max(0, Math.min(1, ((p.e - a.e) * de + (p.n - a.n) * dn) / length2)) : 0;
      best = Math.min(best, Math.hypot(p.e - (a.e + de * t), p.n - (a.n + dn * t)));
    });
  }
  return best;
}
