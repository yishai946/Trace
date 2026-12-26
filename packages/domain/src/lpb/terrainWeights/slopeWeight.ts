import { SLOPE_IGNORED_BY, TERRAIN_PARAMETERS, type TerrainParameters } from './parameters';
import type { CellSlope } from './types';

/**
 * How steepness weighs on a cell, 0 to 1. Flat to `gentleSlopeDeg` is 1; the weight falls straight to 0 at
 * `barrierSlopeDeg` (a cliff or very steep ground is a barrier); a cell that holds a point of `cliffDeg` or more is
 * cut by `cliffFactor`. The book prints no slope figures, so these are our estimate (see `TERRAIN_PARAMETER_REASONS`).
 * Without slope data (the DEM is not loaded for the area) and for a category steepness does not stop, the weight is 1.
 */
export function slopeWeight(
  categoryId: string,
  slope: CellSlope | null,
  parameters: TerrainParameters = TERRAIN_PARAMETERS,
): number {
  if (slope === null || SLOPE_IGNORED_BY.includes(categoryId)) return 1;
  const { gentleSlopeDeg, barrierSlopeDeg, cliffDeg, cliffFactor } = parameters;
  const fall = (barrierSlopeDeg - slope.meanDeg) / (barrierSlopeDeg - gentleSlopeDeg);
  const weight = Math.min(1, Math.max(0, fall));
  return slope.maxDeg >= cliffDeg ? weight * cliffFactor : weight;
}
