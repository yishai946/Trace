import {
  HEX_AREA_SQUARE_METERS,
  HEX_CIRCUMRADIUS_METERS,
  HEX_COARSE_FACTOR,
  cellKey,
  hexCenter,
  hexOfPointAtSize,
} from '../hexGrid';
import type { HexCell } from '../hexGrid';
import type { LngLat } from '../types';

/**
 * Center to corner of a probability cell, meters. Default: the coarse cell of the coverage grid. The final value is
 * decided in #582, so every function takes the size as a parameter.
 */
export const PROBABILITY_CELL_CIRCUMRADIUS_METERS = HEX_CIRCUMRADIUS_METERS * HEX_COARSE_FACTOR;

const SQRT3 = Math.sqrt(3);

/** Area of one probability cell, square meters. */
export function probabilityCellArea(size = PROBABILITY_CELL_CIRCUMRADIUS_METERS): number {
  return ((3 * SQRT3) / 2) * size ** 2;
}

/**
 * The cells of a probability grid whose center lies within `radiusMeters` of `origin` (cell 0,0 is centered on it).
 * Pure planar math in meters, so 200,000 cells take a fraction of a second.
 */
export function cellsWithinRadius(
  origin: LngLat,
  radiusMeters: number,
  size = PROBABILITY_CELL_CIRCUMRADIUS_METERS,
): HexCell[] {
  void origin; // The grid is centered on the origin; cell coordinates do not depend on where it is.
  if (radiusMeters < 0) return [];
  const radiusSquared = radiusMeters ** 2;
  const rMax = Math.floor(radiusMeters / (size * 1.5));
  const cells: HexCell[] = [];
  for (let r = -rMax; r <= rMax; r++) {
    const y = size * 1.5 * r;
    const dx = Math.sqrt(Math.max(0, radiusSquared - y * y));
    const columnWidth = size * SQRT3;
    const qMin = Math.ceil(-dx / columnWidth - r / 2 - 1e-9);
    const qMax = Math.floor(dx / columnWidth - r / 2 + 1e-9);
    for (let q = qMin; q <= qMax; q++) cells.push({ q: q + 0, r: r + 0 });
  }
  return cells;
}

/**
 * The probability cell that holds the center of a coverage cell. The two grids have their own origins; each coverage
 * cell maps to exactly one probability cell.
 */
export function probabilityCellOf(
  coverageOrigin: LngLat,
  coverageCell: HexCell,
  probabilityOrigin: LngLat,
  size = PROBABILITY_CELL_CIRCUMRADIUS_METERS,
): HexCell {
  return hexOfPointAtSize(probabilityOrigin, hexCenter(coverageOrigin, coverageCell), size);
}

/** The two grids a covered part is measured between: each has its own origin; `size` is the probability cell's. */
export interface GridPair {
  coverageOrigin: LngLat;
  probabilityOrigin: LngLat;
  size?: number;
}

/**
 * The part (0 to 1) of a probability cell that is covered: its distinct coverage cells in `coveredCells`, each worth one
 * coverage cell's area, over the cell's area. Cells that map elsewhere are ignored.
 */
export function coveredFraction(grids: GridPair, coveredCells: readonly HexCell[], probabilityCell: HexCell): number {
  const { coverageOrigin, probabilityOrigin, size = PROBABILITY_CELL_CIRCUMRADIUS_METERS } = grids;
  const wanted = cellKey(probabilityCell);
  const inside = new Set<string>();
  for (const cell of coveredCells) {
    if (cellKey(probabilityCellOf(coverageOrigin, cell, probabilityOrigin, size)) === wanted) inside.add(cellKey(cell));
  }
  return Math.min(1, (inside.size * HEX_AREA_SQUARE_METERS) / probabilityCellArea(size));
}
