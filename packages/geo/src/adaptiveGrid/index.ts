import { HEX_AREA_SQUARE_METERS, HEX_CIRCUMRADIUS_METERS, cellKey } from '../hexGrid';
import type { HexCell } from '../hexGrid';
import { cellsWithinRadius, probabilityCellArea, probabilityCellOf } from '../probabilityGrid';
import type { LngLat } from '../types';

/**
 * How far past the book's 95th percentile radius the probability and the map reach (decision 2 in #582). What lies
 * beyond is ROW. The outer 20% are our own estimate, not the book's, and are marked so in the legend and tooltip.
 */
export const ADAPTIVE_RANGE_MARGIN = 0.2;

/** Cell size as a part of the book radius: the fine end of the 2% to 5% band (#841), so the grid is as sharp as the budget allows. */
export const ADAPTIVE_CELL_FRACTION = 0.02;

/** Smallest probability cell, center to corner in meters: four coverage cells wide, the old fixed size. */
export const MIN_PROBABILITY_CELL_CIRCUMRADIUS_METERS = 24;

const MIN_FACTOR = MIN_PROBABILITY_CELL_CIRCUMRADIUS_METERS / HEX_CIRCUMRADIUS_METERS;

/** The radius the probability covers and the map shows: the book's 95th percentile radius plus the margin. */
export function rangeRadius(radius95Meters: number, margin = ADAPTIVE_RANGE_MARGIN): number {
  if (!Number.isFinite(radius95Meters) || radius95Meters <= 0) return 0;
  return radius95Meters * (1 + margin);
}

/**
 * How many coverage cells wide a probability cell is: a whole number, so a probability cell is exactly `factor` squared
 * coverage cells in area and the covered area carries over with no remainder. At least 4 (24 m).
 */
export function adaptiveCellFactor(radius95Meters: number): number {
  if (!Number.isFinite(radius95Meters) || radius95Meters <= 0) return MIN_FACTOR;
  const wanted = Math.round((radius95Meters * ADAPTIVE_CELL_FRACTION) / HEX_CIRCUMRADIUS_METERS);
  return Math.max(MIN_FACTOR, wanted);
}

/** Center to corner of a probability cell for a category, meters: about 2% of its radius, never under 24 m. */
export function adaptiveCellSize(radius95Meters: number): number {
  return adaptiveCellFactor(radius95Meters) * HEX_CIRCUMRADIUS_METERS;
}

/** The grid one probability calculation runs on. */
export interface ProbabilityGrid {
  /** Where the grid is centered, normally the LKP; cell 0,0 is centered on it. */
  origin: LngLat;
  /** Center to corner of a cell, meters. */
  size: number;
  /** Coverage cells across one probability cell. */
  factor: number;
  /** Radius the cells fill, meters: the book radius plus the margin. */
  rangeRadiusMeters: number;
  cellAreaSquareMeters: number;
  cells: HexCell[];
}

/** The probability grid of a category: cell size from its 95th percentile radius, cells filling its range around `origin`. */
export function buildProbabilityGrid(
  origin: LngLat,
  radius95Meters: number,
  margin = ADAPTIVE_RANGE_MARGIN,
): ProbabilityGrid {
  const size = adaptiveCellSize(radius95Meters);
  const range = rangeRadius(radius95Meters, margin);
  return {
    origin,
    size,
    factor: adaptiveCellFactor(radius95Meters),
    rangeRadiusMeters: range,
    cellAreaSquareMeters: probabilityCellArea(size),
    cells: cellsWithinRadius(origin, range, size),
  };
}

/** What the coverage cells in one probability cell add up to. */
export interface CoveredPart {
  cell: HexCell;
  coveredCells: number;
  coveredAreaSquareMeters: number;
  /** 0 to 1: the covered part of the cell's area. */
  fraction: number;
}

/**
 * Groups the covered cells by the probability cell that holds their center, in one pass. Every distinct covered cell lands
 * in exactly one probability cell, so the total covered area is kept. The key of the result is `cellKey` of the
 * probability cell.
 */
export function coverageByProbabilityCell(
  coverageOrigin: LngLat,
  coveredCells: readonly HexCell[],
  grid: ProbabilityGrid,
): Map<string, CoveredPart> {
  const seen = new Set<string>();
  const parts = new Map<string, CoveredPart>();
  for (const covered of coveredCells) {
    const coveredKey = cellKey(covered);
    if (seen.has(coveredKey)) continue;
    seen.add(coveredKey);
    const cell = probabilityCellOf(coverageOrigin, covered, grid.origin, grid.size);
    const key = cellKey(cell);
    const part = parts.get(key) ?? { cell, coveredCells: 0, coveredAreaSquareMeters: 0, fraction: 0 };
    part.coveredCells += 1;
    part.coveredAreaSquareMeters = part.coveredCells * HEX_AREA_SQUARE_METERS;
    part.fraction = Math.min(1, part.coveredAreaSquareMeters / grid.cellAreaSquareMeters);
    parts.set(key, part);
  }
  return parts;
}

/** Probability per square meter: colouring by it keeps cells of different sizes comparable. */
export function cellDensity(probability: number, size: number): number {
  return probability / probabilityCellArea(size);
}

/** The probability of a cell of `size` with the given density. */
export function probabilityOfDensity(density: number, size: number): number {
  return density * probabilityCellArea(size);
}
