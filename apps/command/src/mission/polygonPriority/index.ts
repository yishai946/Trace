import { areaSquareMeters, boundsOf, hexCenter, isInsidePolygon, type LngLat } from '@trace/geo';
import type { MissionPolygon, ProbabilityMap } from '@trace/schemas';
import { useMemo } from 'react';
import { useProbability } from '../missionQueries';

/** How much of the probability map one search area holds (UC-C25). */
export interface PolygonPriority {
  /** POA: the probability of the cells whose center is in the area, as the map was first calculated. */
  initial: number;
  /** POA now: lowered by the coverage searched since. */
  current: number;
  /** POA per square kilometer, so that a large area does not win only by its size. */
  density: number;
}

const SQUARE_METERS_PER_SQUARE_KM = 1_000_000;

/**
 * The POA of each polygon: the sum of the probability of the cells whose center lies inside it. Overlapping polygons
 * each count the cells they share, so the sum over all polygons can pass 100% (decision 38).
 */
export function polygonPriorities(
  polygons: readonly Pick<MissionPolygon, 'id' | 'geometry'>[],
  map: ProbabilityMap | null | undefined,
): Map<string, PolygonPriority> {
  const priorities = new Map<string, PolygonPriority>();
  if (!map) return priorities;
  const centers = map.cells.map((cell) => ({
    point: hexCenter(map.origin, cell, map.cellSizeMeters),
    p: cell.p,
    pInitial: cell.pInitial,
  }));
  for (const polygon of polygons) {
    const [west, south, east, north] = boundsOf(polygon.geometry);
    const inBox = (point: LngLat) => point[0] >= west && point[0] <= east && point[1] >= south && point[1] <= north;
    let initial = 0;
    let current = 0;
    for (const center of centers) {
      if (!inBox(center.point) || !isInsidePolygon(center.point, polygon.geometry)) continue;
      initial += center.pInitial;
      current += center.p;
    }
    const squareKm = areaSquareMeters(polygon.geometry) / SQUARE_METERS_PER_SQUARE_KM;
    priorities.set(polygon.id, { initial, current, density: squareKm > 0 ? current / squareKm : 0 });
  }
  return priorities;
}

const NONE = new Map<string, PolygonPriority>();

/** The POA of the mission's polygons from its latest probability map; empty while there is no map. */
export function usePolygonPriorities(
  missionId: string | undefined,
  polygons: readonly MissionPolygon[] | undefined,
): Map<string, PolygonPriority> {
  const { data } = useProbability(missionId);
  const map = data?.map;
  return useMemo(() => (polygons && map ? polygonPriorities(polygons, map) : NONE), [polygons, map]);
}

export type PolygonSort = 'status' | 'poa' | 'density';

/** The polygons in the order chosen: by status and name as the page lists them, or by POA or density, highest first. */
export function sortByPriority<Row extends { polygon: MissionPolygon }>(
  rows: readonly Row[],
  sort: PolygonSort,
  priorities: ReadonlyMap<string, PolygonPriority>,
): Row[] {
  if (sort === 'status') return [...rows];
  const key = sort === 'poa' ? 'current' : 'density';
  return [...rows].sort(
    (a, b) => (priorities.get(b.polygon.id)?.[key] ?? -1) - (priorities.get(a.polygon.id)?.[key] ?? -1),
  );
}
