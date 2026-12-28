import type { Feature, FeatureCollection, MultiLineString } from 'geojson';
import { HEX_CIRCUMRADIUS_METERS } from '../hexGrid';
import type { LngLat, Polygon } from '../types';
import { accessAngle, accessShares, accessStripeCount } from './access';
import { coveredAt } from './covered';
import { cut, stepsOf } from './partition';
import { distance, frameOf, fromFrame, ringsInFrame, toFrame, type Xy } from './planar';
import { stripeLines, sweep, type Blocked } from './sweep';
import {
  isBlocked,
  nearestSample,
  spacingOf,
  terrainSummary,
  toblerSpeed,
  uphillOf,
  type TerrainSample,
} from './terrain';

export { BLOCKED_SLOPE_DEGREES, STRIPE_SPACING_METERS, type TerrainSample } from './terrain';

export interface ScanSearcher {
  id: string;
  /** How much walking time the searcher takes relative to others: 1 is the norm, higher walks longer. */
  weight: number;
}

export interface ScanRoutesInput {
  polygon: Polygon;
  searchers: readonly ScanSearcher[];
  /** The ground in and around the polygon, e.g. at the centers of the probability cells. Optional. */
  terrain?: readonly TerrainSample[];
  /**
   * Points on a trail or a road: every route starts and ends at the polygon edge nearest them, its stripes running
   * across that edge (#670). Optional.
   */
  accessPoints?: readonly LngLat[];
  /**
   * Centers of the hex cells already searched (#1049): no stripe is laid over them, so a new split does not send
   * anyone over ground that was covered. Optional.
   */
  covered?: readonly LngLat[];
  /** How far from a covered center ground counts as covered. Meters; the hex circumradius by default. */
  coveredRadiusMeters?: number;
  /** Overrides the spacing that follows from the land cover. Meters. */
  spacingMeters?: number;
  /** The narrowest spacing allowed when a trail lays a few more stripes so they split evenly (#670). Meters. */
  minSpacingMeters?: number;
}

export interface ScanRouteProperties {
  searcherId: string;
  /** Walking time by Tobler's hiking function on the slope, seconds. */
  walkSeconds: number;
  lengthMeters: number;
  /** Mean grade walked, rise over run in percent: how steep the route is. */
  meanGradePercent: number;
  /** The spacing between stripes, meters. */
  spacingMeters: number;
}

export type ScanRoute = Feature<MultiLineString, ScanRouteProperties>;

/**
 * The routes and what the ground under them is (#974): `blockedShare` of the polygon is water or too steep and gets no
 * stripe, so it is not searched; `unknownShare` has no terrain data, so it was not checked.
 */
export interface ScanRoutesResult extends FeatureCollection<MultiLineString, ScanRouteProperties> {
  blockedShare: number;
  unknownShare: number;
}

/** The direction the stripes run: along the contours where the ground slopes, else along the polygon's long axis. */
function stripeAngle(polygon: Polygon, terrain: readonly TerrainSample[]): number {
  const frame = frameOf(polygon, 0);
  const uphill = uphillOf(frame, terrain);
  if (uphill) return Math.atan2(uphill.n, uphill.e) + Math.PI / 2;
  // The ring without its closing point, which repeats the first and would weigh it twice.
  const points = (polygon.coordinates[0] ?? []).slice(0, -1).map(([lng = 0, lat = 0]) => toFrame(frame, [lng, lat]));
  const mx = points.reduce((s, p) => s + p.x, 0) / points.length;
  const my = points.reduce((s, p) => s + p.y, 0) / points.length;
  const sxx = points.reduce((s, p) => s + (p.x - mx) ** 2, 0);
  const syy = points.reduce((s, p) => s + (p.y - my) ** 2, 0);
  const sxy = points.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0);
  return Math.atan2(2 * sxy, sxx - syy) / 2;
}

/**
 * The stripe spacing to lay. With a trail the stripes come in pairs, out and back, and the count is raised a little so
 * the pairs split evenly between the searchers (#670); the spacing then shrinks, never grows.
 */
function stripeSpacing(input: {
  rings: readonly Xy[][];
  spacing: number;
  access: number | null;
  searchers: readonly ScanSearcher[];
  minSpacing?: number;
}): number {
  const { rings, spacing, access, searchers, minSpacing } = input;
  if (access === null) return spacing;
  const ys = rings.flat().map((p) => p.y);
  const width = Math.max(...ys) - Math.min(...ys);
  // A hair wider than the exact width per stripe, so rounding up in stripeLines lays exactly this count.
  const count = accessStripeCount({ width, spacing, searchers: searchers.length, minSpacing });
  return (width / count) * (1 + 1e-9);
}

/**
 * Splits a polygon into one scan route per searcher (#605, #604): parallel stripes walked back and forth
 * (boustrophedon), at a spacing that follows what can be seen across the ground, running along the contours where the
 * ground slopes. The walk is cut into consecutive routes with walking times in proportion to the searchers' weights,
 * timed by Tobler's hiking function on the slope. With a trail or a road the stripes run across the edge nearest it
 * instead, walked in pairs, so every route starts and ends there (#670); where the polygon's shape or size does not
 * allow that, the walk starts on the trail side. Every point of a route lies inside the polygon. Pure: no I/O.
 */
export function scanRoutes(input: ScanRoutesInput): ScanRoutesResult {
  const { polygon, searchers, terrain = [], accessPoints = [] } = input;
  const summary = terrainSummary(terrain);
  if (searchers.length === 0) return { type: 'FeatureCollection', features: [], ...summary };
  const access = accessAngle(polygon, accessPoints);
  const paired = access === null ? null : routesAt({ ...input, angle: access, paired: true });
  const routes = paired ?? routesAt({ ...input, angle: stripeAngle(polygon, terrain), paired: false });
  return { type: 'FeatureCollection', features: routes?.features ?? [], ...summary };
}

/**
 * The routes with stripes at `angle`. Paired: walked in pairs from the trail edge, or null when the polygon does not
 * allow it. Otherwise one boustrophedon walk cut by weight, starting on the side nearest the trail, if any (#604).
 */
function routesAt({
  polygon,
  searchers,
  terrain = [],
  accessPoints = [],
  covered = [],
  coveredRadiusMeters = HEX_CIRCUMRADIUS_METERS,
  spacingMeters,
  minSpacingMeters,
  angle,
  paired,
}: ScanRoutesInput & { angle: number; paired: boolean }): FeatureCollection<
  MultiLineString,
  ScanRouteProperties
> | null {
  const frame = frameOf(polygon, angle);
  const rings = ringsInFrame(frame, polygon);
  const spacing = stripeSpacing({
    rings,
    spacing: spacingMeters ?? spacingOf(terrain),
    access: paired ? angle : null,
    searchers,
    minSpacing: minSpacingMeters,
  });
  const entries = accessPoints.map((p) => toFrame(frame, p));
  const lines = paired ? stripeLines(rings, spacing) : towardEntries(stripeLines(rings, spacing), entries);

  const uphill = uphillOf(frame, terrain);
  const sampleAt = nearestSample(frame, terrain);
  const cos = Math.cos(frame.angle);
  const sin = Math.sin(frame.angle);
  // Nothing to check where no sample is blocked, which is most polygons: the stripes are then laid as before.
  const terrainBlocked: Blocked | undefined = terrain.some((s) => isBlocked(s))
    ? (p) => isBlocked(sampleAt({ e: p.x * cos - p.y * sin, n: p.x * sin + p.y * cos }))
    : undefined;
  const searched = coveredAt(
    covered.map((p) => toFrame(frame, p)),
    coveredRadiusMeters,
  );
  const blocked: Blocked | undefined =
    terrainBlocked || searched ? (p) => !!terrainBlocked?.(p) || !!searched?.(p) : undefined;
  const gradeOf = (from: Xy, to: Xy) => {
    const mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 };
    const local = { e: mid.x * cos - mid.y * sin, n: mid.x * sin + mid.y * cos };
    const slope = sampleAt(local)?.slopeDeg;
    if (slope === null || slope === undefined) return 0;
    const rise = Math.tan((Math.min(slope, 89) * Math.PI) / 180);
    if (!uphill) return rise * (2 / Math.PI);
    const length = distance(from, to);
    const de = ((to.x - from.x) * cos - (to.y - from.y) * sin) / length;
    const dn = ((to.x - from.x) * sin + (to.y - from.y) * cos) / length;
    return rise * (de * uphill.e + dn * uphill.n);
  };

  const secondsOf = (from: Xy, to: Xy) => distance(from, to) / toblerSpeed(gradeOf(from, to));
  const weights = searchers.map((s) => s.weight);
  const shares = paired
    ? accessShares({ rings, lines, entries, secondsOf, weights, blocked })
    : cut(stepsOf(sweep(rings, lines, blocked), secondsOf), weights);
  if (shares === null) return null;
  const features: ScanRoute[] = shares.map((share, i) => {
    const climb = share.steps.reduce(
      (sum, step) => sum + Math.abs(gradeOf(step.from, step.to)) * distance(step.from, step.to),
      0,
    );
    return {
      type: 'Feature',
      geometry: {
        type: 'MultiLineString',
        coordinates: share.parts.map((part) => part.map((p) => fromFrame(frame, p))),
      },
      properties: {
        searcherId: searchers[i]?.id ?? '',
        walkSeconds: Math.round(share.seconds),
        lengthMeters: Math.round(share.meters),
        meanGradePercent: share.meters > 0 ? Math.round((climb / share.meters) * 1000) / 10 : 0,
        spacingMeters: spacing,
      },
    };
  });
  return { type: 'FeatureCollection', features };
}

/** The stripes in walking order, starting on the side nearest the trail or road, so the first searcher walks in from it. */
function towardEntries(lines: number[], entries: readonly Xy[]): number[] {
  if (entries.length === 0) return lines;
  const meanY = entries.reduce((sum, p) => sum + p.y, 0) / entries.length;
  const first = lines[0] ?? 0;
  const last = lines.at(-1) ?? 0;
  return Math.abs(meanY - last) < Math.abs(meanY - first) ? [...lines].reverse() : lines;
}
