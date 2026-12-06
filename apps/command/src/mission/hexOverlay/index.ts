import {
  cellKey,
  cellsOfPolygon,
  coarseCell,
  HEX_CIRCUMRADIUS_METERS,
  HEX_COARSE_FACTOR,
  hexCorners,
  type HexCell,
  type LngLat,
  type LngLatBox,
} from '@trace/geo';
import { useMemo } from 'react';
import { GRID_MIN_ZOOM, type MapCoverage, type MapCoverageCell, type MapGrid } from '@trace/map';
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
      coarse: coarseCells(entry.origin, entry.cells),
    });
  }
  return coverage;
}

const NO_RINGS: LngLat[][] = [];

/**
 * The cells one searcher covered, in every polygon, as rings to outline on the map: where they searched, in place of
 * the route that is no longer kept (decision 103).
 */
export function focusRings(covered: readonly PolygonCoverageCells[], participantId: string | null): LngLat[][] {
  if (!participantId) return NO_RINGS;
  return covered.flatMap((entry) =>
    entry.cells
      .filter((cell) => cell.participantIds.includes(participantId))
      .map((cell) => hexCorners(entry.origin, cell)),
  );
}

const COARSE_SIZE = HEX_CIRCUMRADIUS_METERS * HEX_COARSE_FACTOR;
/** About how many fine cells one coarse cell holds (the ratio of their areas). */
const FINE_PER_COARSE = HEX_COARSE_FACTOR ** 2;

/**
 * The covered cells merged into coarse cells for the map zoomed out (decision 103): each coarse cell keeps the most
 * searchers any of its cells had, and the share of its cells that are covered.
 */
export function coarseCells(origin: LngLat, cells: readonly (HexCell & { visitors: number })[]): MapCoverageCell[] {
  const merged = new Map<string, { cell: HexCell; visitors: number; count: number }>();
  for (const cell of cells) {
    const coarse = coarseCell(cell);
    const key = cellKey(coarse);
    const known = merged.get(key);
    merged.set(key, {
      cell: coarse,
      visitors: Math.max(known?.visitors ?? 0, cell.visitors),
      count: (known?.count ?? 0) + 1,
    });
  }
  return [...merged.values()].map(({ cell, visitors, count }) => ({
    ring: hexCorners(origin, cell, COARSE_SIZE),
    visitors,
    share: Math.min(1, count / FINE_PER_COARSE),
  }));
}

/**
 * The hex grid of every polygon, computed here from the polygon and its grid origin: only covered cells are stored
 * on the server, the rest of the grid costs nothing there. A polygon without an entry has no origin yet and no grid.
 */
export function gridOverlay(
  polygons: readonly MissionPolygon[],
  covered: readonly PolygonCoverageCells[],
  within?: LngLatBox,
): MapGrid[] {
  const grid: MapGrid[] = [];
  for (const entry of covered) {
    const polygon = polygons.find((p) => p.id === entry.polygonId);
    if (!polygon) continue;
    const cells = cellsOfPolygon(entry.origin, polygon.geometry, within);
    if (cells.length === 0) continue;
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

/** The visible box, a tenth wider on each side so a short pan still shows the grid while it is computed again. */
function widened({ west, south, east, north }: LngLatBox): LngLatBox {
  const dx = (east - west) / 10;
  const dy = (north - south) / 10;
  return { west: west - dx, south: south - dy, east: east + dx, north: north + dy };
}

const NO_GRID: MapGrid[] = [];

/**
 * The hex grid of the visible part of the polygons, only zoomed in enough to see it (`GRID_MIN_ZOOM`). Its cost
 * follows the screen, not the size or number of search areas: twenty areas cost no more than one. It is computed
 * again only when the view or a polygon's shape or origin changes, not with every Coverage update.
 */
export function useStableGrid(
  polygons: readonly MissionPolygon[],
  covered: readonly PolygonCoverageCells[] | undefined,
  visible: { box: LngLatBox; zoom: number; tilted?: boolean } | null,
): MapGrid[] {
  // A tilted 3D view reaches toward the horizon: no grid there, it would be far too many cells.
  const box = visible && visible.zoom >= GRID_MIN_ZOOM && !visible.tilted ? widened(visible.box) : null;
  const key = box ? `${gridKey(polygons, covered ?? [])}#${Object.values(box).join(',')}` : '';
  // Read through the key: the arrays change identity with every update, the grid only with the key.
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the key holds everything the grid depends on
  return useMemo(() => (box ? gridOverlay(polygons, covered ?? [], box) : NO_GRID), [key]);
}

const NO_COVERAGE: PolygonCoverageCells[] = [];

/**
 * The covered cells to draw, built again only when the cells or a polygon's status change: a polygon update (a
 * rename, an assignment) leaves every ring as it was.
 */
export function useStableCoverage(
  polygons: readonly MissionPolygon[],
  covered: readonly PolygonCoverageCells[] | undefined,
): MapCoverage[] {
  const statuses = polygons.map((p) => `${p.id}:${p.status}`).join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `statuses` holds all the overlay reads from the polygons
  return useMemo(() => coverageOverlay(polygons, covered ?? NO_COVERAGE), [statuses, covered]);
}
