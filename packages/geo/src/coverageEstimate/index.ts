import turfArea from '@turf/area';
import turfBuffer from '@turf/buffer';
import { featureCollection, lineString } from '@turf/helpers';
import turfIntersect from '@turf/intersect';
import turfUnion from '@turf/union';
import type { Feature, MultiPolygon, Polygon as GeoPolygon } from 'geojson';
import { areaSquareMeters, distanceMeters } from '../geometry';
import type { LngLat, Polygon } from '../types';

/** The Coverage Estimate parameters (decision 101, POC values that can be tuned after field tests). */
export const COVERAGE_BUFFER_METERS = 10;
export const COVERAGE_MAX_POINT_ACCURACY_METERS = 30;
export const COVERAGE_MAX_SEGMENT_SECONDS = 60;
export const COVERAGE_MAX_SPEED_METERS_PER_SECOND = 4;

export interface CoveragePoint {
  position: LngLat;
  /** Milliseconds since the epoch. */
  recordedAt: number;
  /** Meters, as the phone reported it; absent when it did not. */
  accuracy?: number | null;
  /** `search` while the searcher was Searching; anything else never counts (UC-S01, UC-S02). */
  context: 'search' | 'safety';
}

/** One searcher's points that belong to the polygon (those recorded while assigned to it, decisions 39 and 72). */
export interface CoverageRoute {
  points: readonly CoveragePoint[];
}

type Area = Feature<GeoPolygon | MultiPolygon>;

function isUsable(point: CoveragePoint): boolean {
  return (
    point.context === 'search' &&
    (point.accuracy === null || point.accuracy === undefined || point.accuracy <= COVERAGE_MAX_POINT_ACCURACY_METERS)
  );
}

function countsAsSegment(a: CoveragePoint, b: CoveragePoint): boolean {
  const seconds = (b.recordedAt - a.recordedAt) / 1000;
  if (seconds <= 0 || seconds > COVERAGE_MAX_SEGMENT_SECONDS) return false;
  return distanceMeters(a.position, b.position) / seconds <= COVERAGE_MAX_SPEED_METERS_PER_SECOND;
}

/**
 * The runs of consecutive counted segments of a route, each as a list of positions. A rejected point, a safety point,
 * a long gap or a GPS jump ends the run; the points stay in the stored route but contribute nothing here.
 */
function countedRuns(route: CoverageRoute): LngLat[][] {
  const ordered = [...route.points].sort((a, b) => a.recordedAt - b.recordedAt);
  const runs: LngLat[][] = [];
  let run: LngLat[] = [];
  let previous: CoveragePoint | null = null;
  for (const point of ordered) {
    if (!isUsable(point)) {
      previous = null;
      run = [];
      continue;
    }
    if (previous && countsAsSegment(previous, point)) {
      if (run.length === 0) {
        run = [previous.position];
        runs.push(run);
      }
      run.push(point.position);
    } else {
      run = [];
    }
    previous = point;
  }
  return runs;
}

/** The searched ground before it is cut to a polygon: the union of the search strips of everything counted so far. */
export type SearchedArea = Area;

/** Joins two areas; a pair with one missing is the other. */
function unionPair(first: Area | undefined, second: Area | undefined): Area | null {
  if (first && second) return turfUnion(featureCollection([first, second]));
  return first ?? second ?? null;
}

/** Joins areas two at a time, level by level, so no single union has to hold every strip at once. */
function unionTree(areas: readonly Area[]): Area | null {
  let level = [...areas];
  while (level.length > 1) {
    const next: Area[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const united = unionPair(level[i], level[i + 1]);
      if (united) next.push(united);
    }
    level = next;
  }
  return level[0] ?? null;
}

function stripsOf(points: readonly CoveragePoint[]): Area[] {
  return countedRuns({ points })
    .map((run) => turfBuffer(lineString(run), COVERAGE_BUFFER_METERS, { units: 'meters' }))
    .filter((strip): strip is Area => strip !== undefined);
}

/**
 * Adds a route's new points to the searched ground. `cursor` is the last point already counted for this route (null
 * for a route that has none), so the segment between it and the first new point is counted too. The new points must be
 * newer than the cursor; a point older than it changes segments already counted, so the caller rebuilds instead.
 * Returns the extended ground and the new cursor, to be stored for the next call. The result equals the one
 * `searchedArea` gives for all the points at once.
 */
export function extendSearchedArea(
  area: SearchedArea | null,
  cursor: CoveragePoint | null,
  points: readonly CoveragePoint[],
): { area: SearchedArea | null; cursor: CoveragePoint | null } {
  const ordered = [...points].sort((a, b) => a.recordedAt - b.recordedAt);
  const last = ordered[ordered.length - 1];
  if (!last) return { area, cursor };
  const strips = stripsOf(cursor ? [cursor, ...ordered] : ordered);
  return { area: unionTree(area ? [area, ...strips] : strips), cursor: last };
}

/** The searched ground of routes counted from their first point. */
export function searchedArea(routes: readonly CoverageRoute[]): SearchedArea | null {
  return unionTree(routes.flatMap((route) => stripsOf(route.points)));
}

/** The searched ground cut to the polygon; null when none of it lies inside. */
export function cutToPolygon(polygon: Polygon, area: SearchedArea | null): GeoPolygon | MultiPolygon | null {
  if (!area) return null;
  const inside = turfIntersect(featureCollection([area, { type: 'Feature', properties: {}, geometry: polygon }]));
  return inside?.geometry ?? null;
}

/** The searched ground of one polygon: all the searchers' strips cut to the polygon; null when nothing counted. */
export function coverageArea(polygon: Polygon, routes: readonly CoverageRoute[]): GeoPolygon | MultiPolygon | null {
  return cutToPolygon(polygon, searchedArea(routes));
}

/**
 * Coverage Estimate of a polygon from the searched ground, in whole percent (UC-S02, decisions 11, 39, 41, 57, 72, 101):
 * the searched ground inside the polygon divided by the polygon's area; capped at 100 and rounded down.
 */
export function coveragePercentOfArea(polygon: Polygon, area: SearchedArea | null): number {
  const inside = cutToPolygon(polygon, area);
  if (!inside) return 0;
  const polygonArea = areaSquareMeters(polygon);
  if (polygonArea <= 0) return 0;
  const ratio = turfArea({ type: 'Feature', properties: {}, geometry: inside }) / polygonArea;
  return Math.min(100, Math.floor(ratio * 100 + 1e-6));
}

/**
 * Coverage Estimate of one polygon, in whole percent, from the routes of the searchers. Segments outside Searching,
 * outside the polygon, paused, without a usable GPS, with a long gap or an impossible speed do not count.
 */
export function coveragePercent(polygon: Polygon, routes: readonly CoverageRoute[]): number {
  return coveragePercentOfArea(polygon, searchedArea(routes));
}
