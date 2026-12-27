import { lpbDispersionTables, lpbGeneralDispersionTables } from '../index';
import { TERRAIN_PARAMETERS, type TerrainParameters } from '../terrainWeights/parameters';
import { softenedMultiplier } from '../terrainWeights/terrainWeights';
import type { LpbDispersionTable } from '../types';
import type { TravelDirection } from '../../missionProfile';

/** Degrees clockwise from north of each compass point the commander can give as the direction of travel. */
const COMPASS_BEARING: Record<TravelDirection, number> = {
  n: 0,
  ne: 45,
  e: 90,
  se: 135,
  s: 180,
  sw: 225,
  w: 270,
  nw: 315,
};

export function compassBearing(direction: TravelDirection): number {
  return COMPASS_BEARING[direction];
}

/** The book prints 0 for several 25% and 50% points; the curve needs the points apart to have a density. */
const MIN_GAP_DEGREES = 1;
const HALF_CIRCLE = 180;
const SHARES = [0, 0.25, 0.5, 0.75, 0.95, 1] as const;

/** A table with all four percentiles and the number of cases. */
export function isCompleteDispersion(table: LpbDispersionTable): boolean {
  const { n, p25, p50, p75, p95 } = table;
  return n !== null && n > 0 && p25 !== null && p50 !== null && p75 !== null && p95 !== null;
}

export interface PickedDispersion {
  table: LpbDispersionTable;
  /**
   * `exact` is the table of the climate asked for (or of every climate), `replaced` one of another climate, and
   * `general` the book's pooled table of all subjects, for a category with none of its own (less precise).
   */
  selection: 'exact' | 'replaced' | 'general';
}

/**
 * The dispersion table of a category for a climate: that climate's when the book has it with numbers, else the
 * temperate one, else any (urban has none in the book, and some categories are printed for one climate only). A category
 * with no table of its own gets the book's general table of all subjects for the climate, else the temperate one,
 * marked `general`. Only a category the book has no table for at all, in any climate, gets the general one.
 */
export function selectDispersionTable(category: string, climate: string | null): PickedDispersion {
  const complete = lpbDispersionTables(category).filter(isCompleteDispersion);
  const same = complete.find((table) => table.climate === climate || table.climate === 'all');
  const table = same ?? complete.find((table) => table.climate === 'temperate') ?? complete[0];
  if (table) return { table, selection: same ? 'exact' : 'replaced' };
  const general = lpbGeneralDispersionTables().filter(isCompleteDispersion);
  const pooled =
    general.find((candidate) => candidate.climate === climate) ??
    general.find((candidate) => candidate.climate === 'temperate');
  if (!pooled) throw new RangeError('The book has no general dispersion table');
  return { table: pooled, selection: 'general' };
}

export interface DispersionModel {
  table: LpbDispersionTable;
  /** Share of the cases found within `degrees` (0 to 180) of the direction of travel, either side. */
  cdf(degrees: number): number;
  /** How far the column is trusted, 0 to 1: `n / (n + halfWeightCases)`. */
  trust: number;
  /** The cases behind the column. */
  cases: number;
  parameters: TerrainParameters;
}

/**
 * The angular layer of a table: a curve through the book's 25/50/75/95% points, from 0 at 0 degrees to 1 at 180
 * (straight between the points, so each stretch has the density the book's own numbers give it). A point the book
 * prints as 0, or the same as the one before it, is moved a degree on, so the curve has no spike.
 */
export function dispersionModel(
  table: LpbDispersionTable,
  parameters: TerrainParameters = TERRAIN_PARAMETERS,
): DispersionModel {
  const { n, p25, p50, p75, p95 } = table;
  if (!isCompleteDispersion(table) || n === null || p25 === null || p50 === null || p75 === null || p95 === null) {
    throw new RangeError('The dispersion table needs the cases and all four percentiles');
  }
  const knots: number[] = [0];
  for (const degrees of [p25, p50, p75, p95]) {
    const previous = knots.at(-1) ?? 0;
    knots.push(Math.max(degrees, previous + MIN_GAP_DEGREES));
  }
  knots.push(HALF_CIRCLE);
  // Points printed near 180 are pulled back so that no stretch has zero width.
  for (let index = knots.length - 2; index > 0; index--) {
    knots[index] = Math.min(knots[index] ?? 0, (knots[index + 1] ?? HALF_CIRCLE) - MIN_GAP_DEGREES);
  }
  function cdf(degrees: number): number {
    if (degrees <= 0) return 0;
    if (degrees >= HALF_CIRCLE) return 1;
    const index = knots.findIndex((knot) => degrees <= knot);
    const upper = knots[index] ?? HALF_CIRCLE;
    const lower = knots[index - 1] ?? 0;
    const from = SHARES[index - 1] ?? 0;
    const to = SHARES[index] ?? 1;
    return from + ((to - from) * (degrees - lower)) / (upper - lower);
  }
  return { table, cdf, trust: n / (n + parameters.halfWeightCases), cases: n, parameters };
}

/**
 * The multiplier of a cell by how far its direction from the last known point is from the direction of travel.
 * `offsetDegrees` is that difference (0 to 180), and the cell is the stretch of `halfWidthDegrees` either side of it,
 * so a wide cell near the center is not judged by its middle alone. The multiplier is the book's share of cases in that
 * stretch over the share an even spread would put there: 1 is "no preference". It is moved toward 1 by how few cases the
 * column rests on and kept between a fifth and 5 (the terrain weights' rule, decision in #582), so it only shares out
 * the mass of a distance ring and never changes how far people go. The softening is our estimate, not the book's.
 */
export function directionWeight(model: DispersionModel, offsetDegrees: number, halfWidthDegrees: number): number {
  const offset = Math.min(HALF_CIRCLE, Math.max(0, Math.abs(offsetDegrees)));
  const low = Math.max(0, offset - halfWidthDegrees);
  const high = Math.min(HALF_CIRCLE, offset + halfWidthDegrees);
  if (!(high > low)) return 1;
  const raw = ((model.cdf(high) - model.cdf(low)) * HALF_CIRCLE) / (high - low);
  return softenedMultiplier(raw, model.cases, model.parameters);
}
