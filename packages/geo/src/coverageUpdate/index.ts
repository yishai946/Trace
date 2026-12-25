import { COVERAGE_BUFFER_METERS } from '../coverageEstimate';
import { cumulativeProbabilityOfDetection } from '../sweepWidth';

/**
 * Width of the strip a searcher's route covers: the coverage buffer on each side of the track (UC-S02). Only covered
 * cells are saved, not the track (decision 103), so a track's length is estimated as covered area over this width.
 */
export const COVERAGE_STRIP_WIDTH_METERS = 2 * COVERAGE_BUFFER_METERS;

/** What one probability cell needs to know about the search that went through it. */
export interface CellSearch {
  /** The cell's area, square meters. */
  areaSquareMeters: number;
  /** Sweep width of the ground in the cell, meters (from its land cover). */
  sweepWidthMeters: number;
  /** The covered area in the cell of each searcher, square meters; a searcher appears once, however many passes. */
  coveredAreaPerSearcher: readonly number[];
  /** Width of the strip a track covers, meters. Default `COVERAGE_STRIP_WIDTH_METERS`; a sensitivity run moves it (#601). */
  stripWidthMeters?: number;
}

const positive = (value: number): number => (Number.isFinite(value) && value > 0 ? value : 0);

/**
 * Probability of detection of a cell (UC-S06): each searcher's track length is estimated as covered area over the strip
 * width, its coverage is C = W x L / A, and the searchers' coverages add up: POD = 1 - e^(-sum C). A different searcher
 * raises it, the same searcher's repeated pass does not (the covered area is counted once).
 */
export function cellPod(search: CellSearch): number {
  const area = positive(search.areaSquareMeters);
  if (area === 0) return 0;
  const strip = positive(search.stripWidthMeters ?? COVERAGE_STRIP_WIDTH_METERS);
  if (strip === 0) return 0;
  const coverages = search.coveredAreaPerSearcher.map(
    (covered) => (positive(search.sweepWidthMeters) * (positive(covered) / strip)) / area,
  );
  return cumulativeProbabilityOfDetection(coverages);
}

export interface CoverageUpdateResult {
  /** The new probability of each cell, in the order given. */
  probabilities: number[];
  /** The new probability of everything outside the cells. */
  rowProbability: number;
}

/**
 * The map after a search (Koopman, the book p. 318): p_new = p x (1 - POD), then everything is divided by the new total so
 * the cells and the rest of the world add up to 1 again. The rest of the world is not searched, so it keeps its
 * proportion to the unsearched cells. A POD under 1 keeps a searched cell above 0 (coverage is an estimate).
 */
export function updateForCoverage(
  initial: readonly number[],
  pods: readonly number[],
  rowProbability: number,
): CoverageUpdateResult {
  const remaining = initial.map((p, index) => positive(p) * (1 - Math.min(1, positive(pods[index] ?? 0))));
  const total = remaining.reduce((sum, p) => sum + p, 0) + positive(rowProbability);
  if (total === 0) return { probabilities: remaining, rowProbability: 0 };
  return { probabilities: remaining.map((p) => p / total), rowProbability: positive(rowProbability) / total };
}
