import type { Feature, FeatureCollection, MultiLineString } from 'geojson';
import type { LngLat, Polygon } from '../types';
import { accessAngle, accessShares, accessStripeCount } from './access';
import { cut, stepsOf } from './partition';
import { distance, frameOf, fromFrame, ringsInFrame, toFrame, type Xy } from './planar';
import { stripeLines, sweep } from './sweep';
import { nearestSample, spacingOf, toblerSpeed, uphillOf, type TerrainSample } from './terrain';

export { STRIPE_SPACING_METERS, type TerrainSample } from './terrain';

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
 * instead, walked in pairs, so every route starts and ends there (#670). Every point of a route lies inside the
 * polygon. Pure: no I/O.
 */
export function scanRoutes({
  polygon,
  searchers,
  terrain = [],
  accessPoints = [],
  spacingMeters,
  minSpacingMeters,
}: ScanRoutesInput): FeatureCollection<MultiLineString, ScanRouteProperties> {
  if (searchers.length === 0) return { type: 'FeatureCollection', features: [] };
  const access = accessAngle(polygon, accessPoints);
  const frame = frameOf(polygon, access ?? stripeAngle(polygon, terrain));
  const rings = ringsInFrame(frame, polygon);
  const spacing = stripeSpacing({
    rings,
    spacing: spacingMeters ?? spacingOf(terrain),
    access,
    searchers,
    minSpacing: minSpacingMeters,
  });
  const lines = stripeLines(rings, spacing);

  const uphill = uphillOf(frame, terrain);
  const sampleAt = nearestSample(frame, terrain);
  const cos = Math.cos(frame.angle);
  const sin = Math.sin(frame.angle);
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
  const shares =
    (access === null ? null : accessShares({ rings, lines, secondsOf, weights })) ??
    cut(stepsOf(sweep(rings, lines), secondsOf), weights);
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
