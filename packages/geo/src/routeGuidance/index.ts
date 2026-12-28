import { fromItm, toItm } from '../itm';
import { routeProgress } from '../routeProgress';
import type { LngLat } from '../types';

export type GuidanceState = 'on' | 'turn' | 'break' | 'off' | 'done';
export type Turn = 'straight' | 'left' | 'right' | 'back';

export interface RouteGuidance {
  /**
   * `on`: walking a stripe; `turn`: a turn is near; `break`: the next part to walk is far from here, e.g. beyond water
   * or a cliff the route does not cross, so no straight line is drawn to it; `off`: away from the route; `done`.
   */
  state: GuidanceState;
  turn: Turn;
  /** To the turn or the end of the stripe (`on`, `turn`), to the next part (`break`), to the route (`off`); else 0. */
  distanceMeters: number;
  /** Compass bearing, degrees clockwise from north, to the next part (`break`) or the route (`off`); else null. */
  bearingDegrees: number | null;
  /** Where the next part is (`break`) or the nearest point of the route (`off`), to show on the map; else null. */
  targetPoint: LngLat | null;
  /** Of the route still to walk, meters. */
  remainingMeters: number;
  /** The walked share of the route, 0 to 1. */
  doneShare: number;
}

export interface RouteGuidanceInput {
  lines: readonly LngLat[][];
  position: LngLat;
  /** Where the searcher walked, as `routeProgress` takes it. */
  walked: readonly LngLat[];
  /** A route point this near a walked point counts as walked. */
  walkedRadiusMeters: number;
  /** Farther than this from the route is `off`. */
  offRouteMeters: number;
  /** Once `off`, the searcher is back on the route only nearer than this, so the card does not flip at the edge. */
  backOnRouteMeters: number;
  /** The state shown a moment ago. */
  previous?: GuidanceState | null;
  /** A next part farther than this is a `break`: the searcher is not simply walking on. */
  breakMeters: number;
  /** A turn nearer than this is `turn`. */
  turnWithinMeters: number;
}

interface Local {
  e: number;
  n: number;
}

const local = (point: LngLat): Local => {
  const { easting, northing } = toItm(point);
  return { e: easting, n: northing };
};
const lngLatOf = (p: Local): LngLat => fromItm({ easting: p.e, northing: p.n });
const meters = (a: Local, b: Local) => Math.hypot(b.e - a.e, b.n - a.n);
const bearingOf = (a: Local, b: Local) => ((Math.atan2(b.e - a.e, b.n - a.n) * 180) / Math.PI + 360) % 360;
/** The turn from one bearing to another, degrees, -180 to 180: positive to the right. */
const turnBetween = (from: number, to: number) => ((to - from + 540) % 360) - 180;

/** A turn sharper than this many degrees from the way walked counts as a turn. */
const CORNER_DEGREES = 45;
/** A turn at least this sharp is a turn back. */
const BACK_DEGREES = 150;

/** The nearest point of the lines to the position, and how far it is. */
function nearestOnRoute(position: LngLat, lines: readonly LngLat[][]): { point: Local; meters: number } | null {
  const p = local(position);
  let best: { point: Local; meters: number } | null = null;
  for (const line of lines) {
    const xs = line.map(local);
    xs.forEach((a, i) => {
      const b = xs[i + 1] ?? a;
      const de = b.e - a.e;
      const dn = b.n - a.n;
      const length2 = de * de + dn * dn;
      const t = length2 ? Math.max(0, Math.min(1, ((p.e - a.e) * de + (p.n - a.n) * dn) / length2)) : 0;
      const point = { e: a.e + de * t, n: a.n + dn * t };
      const distance = meters(p, point);
      if (!best || distance < best.meters) best = { point, meters: distance };
    });
  }
  return best;
}

/**
 * The part of the route still to walk that the searcher is nearest, from its vertex nearest them on, and how far that
 * vertex is. Not simply the first part in route order: a searcher who started mid-route or skipped a stripe is guided
 * along what is near them, not back to the first unwalked point.
 */
function nearestRun(remaining: readonly LngLat[][], here: Local): { run: Local[]; toStart: number } | null {
  let best: { run: Local[]; toStart: number } | null = null;
  for (const line of remaining) {
    const points = line.map(local);
    let index = 0;
    points.forEach((p, i) => {
      if (meters(here, p) < meters(here, points[index] ?? p)) index = i;
    });
    const toStart = meters(here, points[index] ?? here);
    if (!best || toStart < best.toStart) best = { run: points.slice(index), toStart };
  }
  return best;
}

/** From the start of a run: the way to its first sharp turn, if any, and the turn it makes. */
function firstTurn(run: readonly Local[]): { atMeters: number; turn: Turn } | { atMeters: number; turn: null } {
  let walked = 0;
  let heading: number | null = null;
  for (let i = 1; i < run.length; i += 1) {
    const a = run[i - 1];
    const b = run[i];
    if (!a || !b || meters(a, b) === 0) continue;
    const bearing = bearingOf(a, b);
    heading ??= bearing;
    const change = turnBetween(heading, bearing);
    if (Math.abs(change) >= CORNER_DEGREES) {
      const turn = Math.abs(change) >= BACK_DEGREES ? 'back' : change > 0 ? 'right' : 'left';
      return { atMeters: walked, turn };
    }
    walked += meters(a, b);
  }
  return { atMeters: walked, turn: null };
}

const lengthOf = (lines: readonly LngLat[][]) =>
  lines.reduce((sum, line) => sum + line.slice(1).reduce((s, p, i) => s + meters(local(line[i] ?? p), local(p)), 0), 0);

/**
 * What a searcher on a scan route is told now (#1032), worked out on the phone from the route, their position and
 * where they walked. No detour is planned: the next part of the route may lie beyond water or a cliff the route
 * leaves out, so `break` gives only a distance and a compass bearing, never a path across.
 */
export function routeGuidance(input: RouteGuidanceInput): RouteGuidance {
  const { lines, position, walked, walkedRadiusMeters } = input;
  const { remaining, doneShare } = routeProgress(lines, walked, walkedRadiusMeters);
  const remainingMeters = Math.round(lengthOf(remaining));
  const base = {
    turn: 'straight' as const,
    distanceMeters: 0,
    bearingDegrees: null,
    targetPoint: null,
    remainingMeters,
    doneShare,
  };
  const here = local(position);
  const ahead = nearestRun(remaining, here);
  if (!ahead) return { ...base, state: 'done' };
  const { run, toStart } = ahead;
  const nearest = nearestOnRoute(position, lines);
  const offAt = input.previous === 'off' ? input.backOnRouteMeters : input.offRouteMeters;
  if (nearest && nearest.meters > offAt) {
    const distanceMeters = Math.round(nearest.meters);
    const bearingDegrees = Math.round(bearingOf(here, nearest.point)) % 360;
    return { ...base, state: 'off', distanceMeters, bearingDegrees, targetPoint: lngLatOf(nearest.point) };
  }
  const start = run[0];
  if (start && toStart > input.breakMeters) {
    const bearingDegrees = Math.round(bearingOf(here, start)) % 360;
    return {
      ...base,
      state: 'break',
      distanceMeters: Math.round(toStart),
      bearingDegrees,
      targetPoint: lngLatOf(start),
    };
  }
  const { atMeters, turn } = firstTurn(run);
  const distanceMeters = Math.round(atMeters);
  const near = turn !== null && atMeters <= input.turnWithinMeters;
  return { ...base, state: near ? 'turn' : 'on', turn: turn ?? 'straight', distanceMeters };
}
