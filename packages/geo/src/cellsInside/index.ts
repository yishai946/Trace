import { boundsOf, isInsidePolygon } from '../geometry';
import type { LngLatPolygon } from '../simplify';
import type { LngLat } from '../types';

/** The cells whose center lies inside the polygon: how a search area's share of the probability map is counted. */
export function cellsInside<T extends { point: LngLat }>(polygon: LngLatPolygon, cells: readonly T[]): T[] {
  const [west, south, east, north] = boundsOf(polygon);
  return cells.filter(
    ({ point }) =>
      point[0] >= west && point[0] <= east && point[1] >= south && point[1] <= north && isInsidePolygon(point, polygon),
  );
}
