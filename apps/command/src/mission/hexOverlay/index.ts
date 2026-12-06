import { cellsOfPolygon, hexCorners } from '@trace/geo';
import { useMemo } from 'react';
import type { MapCoverage, MapGrid } from '@trace/map';
import type { MissionPolygon, PolygonCoverageCells } from '@trace/schemas';

/**
 * The cells covered so far in every polygon that has some (UC-S02), in the polygon's status color and redder the more
 * different searchers passed through. The server counts them (see `GET /coverage-cells`); the browser only draws them.
 */
export function coverageOverlay(
  polygons: readonly MissionPolygon[],
  covered: readonly PolygonCoverageCells[],
): MapCoverage[] {
  const coverage: MapCoverage[] = [];
  for (const entry of covered) {
    const polygon = polygons.find((p) => p.id === entry.polygonId);
    if (!polygon || entry.cells.length === 0) continue;
    coverage.push({
      polygonId: polygon.id,
      status: polygon.status,
      cells: entry.cells.map((cell) => ({ ring: hexCorners(entry.origin, cell), visitors: cell.visitors })),
    });
  }
  return coverage;
}

/**
 * The hex grid of every polygon, computed here from the polygon and its grid origin: only covered cells are stored
 * on the server, the rest of the grid costs nothing there. A polygon without an entry has no origin yet and no grid.
 */
export function gridOverlay(polygons: readonly MissionPolygon[], covered: readonly PolygonCoverageCells[]): MapGrid[] {
  const grid: MapGrid[] = [];
  for (const entry of covered) {
    const polygon = polygons.find((p) => p.id === entry.polygonId);
    if (!polygon) continue;
    const cells = cellsOfPolygon(entry.origin, polygon.geometry);
    grid.push({ polygonId: polygon.id, rings: cells.map((cell) => hexCorners(entry.origin, cell)) });
  }
  return grid;
}

/** What the grid depends on: each polygon's shape and grid origin, not its status, Coverage or covered cells. */
export function gridKey(polygons: readonly MissionPolygon[], covered: readonly PolygonCoverageCells[]): string {
  return covered
    .map((entry) => {
      const polygon = polygons.find((p) => p.id === entry.polygonId);
      return polygon ? `${polygon.id}:${entry.origin.join(',')}:${JSON.stringify(polygon.geometry.coordinates)}` : '';
    })
    .join('|');
}

/**
 * The hex grid, computed again only when a polygon's shape or origin changes. The covered cells and the polygons'
 * Coverage change with every batch of points; the grid of a large polygon has tens of thousands of cells, so building
 * and drawing it again each time made the map crawl.
 */
export function useStableGrid(
  polygons: readonly MissionPolygon[],
  covered: readonly PolygonCoverageCells[] | undefined,
): MapGrid[] {
  const key = gridKey(polygons, covered ?? []);
  // Read through the key: the arrays change identity with every update, the grid only with the key.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the key holds everything the grid depends on
  return useMemo(() => gridOverlay(polygons, covered ?? []), [key]);
}
