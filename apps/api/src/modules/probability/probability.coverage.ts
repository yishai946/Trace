import {
  cellPod,
  coverageByProbabilityCell,
  hexCenter,
  probabilityCellArea,
  sweepWidthMeters,
  type HexCell,
  type LngLat,
  type ProbabilityGrid,
} from '@trace/geo';
import { PointGeometry } from '@trace/schemas';
import { and, eq, inArray, isNotNull, isNull } from 'drizzle-orm';
import type { Db, Tx } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { polygonCells, polygons } from '../../db/schema';
import { terrainAtPoints } from '../terrain';

/** The grid of a map, as much of it as the coverage needs: where it is centered and how big a cell is. */
export interface CoverageGrid {
  origin: LngLat;
  size: number;
}

/** The area each searcher covered, square meters, by the probability cell (its `cellKey`) it lies in. */
export type CoveredAreas = Map<string, Map<string, number>>;

const gridOf = ({ origin, size }: CoverageGrid): ProbabilityGrid => ({
  origin,
  size,
  factor: 0,
  rangeRadiusMeters: 0,
  cellAreaSquareMeters: probabilityCellArea(size),
  cells: [],
});

/**
 * What every searcher of the mission covered, in the probability cells of `grid` (UC-S06). Each polygon has its own
 * coverage grid, so its cells are mapped to the probability cell that holds their center, and a searcher's area is added
 * up over the polygons. A polygon that was deleted no longer counts. A searcher's cells are distinct, so passing the
 * same ground again adds nothing.
 */
export async function coveredAreasOf(db: Db | Tx, missionId: string, grid: CoverageGrid): Promise<CoveredAreas> {
  const found = await db
    .select({ id: polygons.id, origin: asGeoJson(polygons.gridOrigin) })
    .from(polygons)
    .where(and(eq(polygons.missionId, missionId), isNull(polygons.deletedAt), isNotNull(polygons.gridOrigin)));
  const areas: CoveredAreas = new Map();
  if (found.length === 0) return areas;
  const rows = await db
    .select({
      polygonId: polygonCells.polygonId,
      q: polygonCells.q,
      r: polygonCells.r,
      participationId: polygonCells.participationId,
    })
    .from(polygonCells)
    .where(
      inArray(
        polygonCells.polygonId,
        found.map((polygon) => polygon.id),
      ),
    );
  const probabilityGrid = gridOf(grid);
  for (const polygon of found) {
    const origin = PointGeometry.parse(JSON.parse(polygon.origin)).coordinates;
    const bySearcher = new Map<string, HexCell[]>();
    for (const row of rows) {
      if (row.polygonId !== polygon.id) continue;
      bySearcher.set(row.participationId, [...(bySearcher.get(row.participationId) ?? []), { q: row.q, r: row.r }]);
    }
    for (const [searcher, cells] of bySearcher) {
      for (const [key, part] of coverageByProbabilityCell(origin, cells, probabilityGrid)) {
        const perSearcher = areas.get(key) ?? new Map<string, number>();
        perSearcher.set(searcher, (perSearcher.get(searcher) ?? 0) + part.coveredAreaSquareMeters);
        areas.set(key, perSearcher);
      }
    }
  }
  return areas;
}

/**
 * The probability of detection of each cell that was searched, by the key of the cell. The sweep width follows the land
 * cover at the cell's center; without terrain data (or without a class) it is the open-ground default (#843).
 */
export async function podsOf(
  db: Db,
  areas: CoveredAreas,
  grid: CoverageGrid & { terrainReady: boolean },
): Promise<Map<string, number>> {
  const keys = [...areas.keys()];
  const cells = keys.map((key): HexCell => {
    const [q = 0, r = 0] = key.split(',').map(Number);
    return { q, r };
  });
  const centers = cells.map((cell) => hexCenter(grid.origin, cell, grid.size));
  const terrain = grid.terrainReady ? await terrainAtPoints(db, centers) : [];
  const area = probabilityCellArea(grid.size);
  const pods = new Map<string, number>();
  for (const [index, key] of keys.entries()) {
    pods.set(
      key,
      cellPod({
        areaSquareMeters: area,
        sweepWidthMeters: sweepWidthMeters(terrain[index]?.landCover ?? null),
        coveredAreaPerSearcher: [...(areas.get(key)?.values() ?? [])],
      }),
    );
  }
  return pods;
}
