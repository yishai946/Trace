import {
  combineLayers,
  distanceModel,
  selectDistanceTable,
  type LpbDistanceTable,
  type TerrainWeights,
} from '@trace/domain';
import { buildProbabilityGrid, distanceMeters, hexCenter, type HexCell, type LngLat } from '@trace/geo';
import { PROBABILITY_LEVELS, type ProbabilityContainment } from '@trace/schemas';
import type { TerrainPoint } from '../terrain';

/** What the terrain layers say about the middle of each cell, in the order given; null when the terrain is not loaded. */
export interface CellTerrain {
  cellWeights: number[];
  weights: TerrainWeights;
  layers: { slope: boolean; landCover: boolean };
}

export interface ProbabilityInput {
  origin: LngLat;
  categoryId: string;
  terrainType: string | null;
  /** The terrain weight of each point; absent (or null) means the terrain is missing and every weight is 1. */
  terrainOf?: (points: TerrainPoint[], cellRadiusMeters: number) => Promise<CellTerrain>;
}

export interface ComputedCell {
  cell: HexCell;
  p: number;
  weight: number;
}

export interface ComputedProbability {
  cells: ComputedCell[];
  rowProbability: number;
  cellSizeMeters: number;
  radius95Meters: number;
  rangeRadiusMeters: number;
  containment: ProbabilityContainment[];
  table: LpbDistanceTable;
  terrain: CellTerrain | null;
}

/** The smallest sets of cells that hold 25, 50, 75 and 95% of all the probability (the rest of the world included). */
export function containmentOf(cells: readonly { p: number }[]): ProbabilityContainment[] {
  const sorted = cells.map((cell) => cell.p).sort((a, b) => b - a);
  return PROBABILITY_LEVELS.map((level) => {
    let sum = 0;
    for (const [index, p] of sorted.entries()) {
      sum += p;
      // A hair of slack, so a level that the cells reach exactly is not missed by float error.
      if (sum >= level - 1e-12) return { level, cells: index + 1, minProbability: p };
    }
    return { level, cells: sorted.length, minProbability: null };
  });
}

/**
 * The probability map of a missing person (UC-S05): the adaptive grid around the LKP, the book's distance layer
 * (#590) and the terrain weights (#591, #592) put together so that each distance ring keeps the mass of the distance
 * layer and the weights only share it out inside the ring (#842). Null when the book has no complete distance table
 * for the category. Experience is not an input: it stays out of the calculation.
 */
export async function computeProbability(input: ProbabilityInput): Promise<ComputedProbability | null> {
  const picked = selectDistanceTable(input.categoryId, input.terrainType);
  if (!picked) return null;
  const model = distanceModel(input.categoryId, picked.selector);
  const radius95Meters = (picked.table.p95 ?? 0) * 1000;
  const grid = buildProbabilityGrid(input.origin, radius95Meters);
  const centers = grid.cells.map((cell) => hexCenter(grid.origin, cell, grid.size));
  const terrain = input.terrainOf
    ? await input.terrainOf(
        centers.map(([lon, lat]) => ({ lon, lat })),
        grid.size,
      )
    : null;
  const combined = combineLayers(
    centers.map((center, index) => ({
      distanceMeters: distanceMeters(input.origin, center),
      areaSquareMeters: grid.cellAreaSquareMeters,
      weight: terrain?.cellWeights[index] ?? 1,
    })),
    model,
  );
  const cells = grid.cells.map((cell, index) => ({
    cell,
    p: combined.probabilities[index] ?? 0,
    weight: terrain?.cellWeights[index] ?? 1,
  }));
  return {
    cells,
    rowProbability: combined.rowProbability,
    cellSizeMeters: grid.size,
    radius95Meters,
    rangeRadiusMeters: grid.rangeRadiusMeters,
    containment: containmentOf(cells),
    table: picked.table,
    terrain,
  };
}
