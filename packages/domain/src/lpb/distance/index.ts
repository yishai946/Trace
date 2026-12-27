import { lpbDistanceTables } from '../index';
import type { LpbDistanceTable } from '../types';
import { monotoneCurve } from './pchip';

/** The map reaches this much past the 95% radius (plan decision 2: 95% plus 20%). */
export const MAP_REACH_BEYOND_P95 = 1.2;
/** The mass beyond the 95% radius. The tail takes what fits up to the map edge; the rest is ROW (rest of world). */
const BEYOND_P95 = 0.05;
/** Lowest exponent of the power law below the 25% radius. */
export const DISTANCE_MIN_POWER = 0.5;

/** The values of the distance layer that are ours, not the book's; a sensitivity run moves them (#601). */
export interface DistanceTuning {
  /** How far past the 95% radius the map reaches, as a share of that radius. Default `MAP_REACH_BEYOND_P95 - 1`. */
  reachMargin?: number;
  /** Lowest exponent of the power law below the 25% radius. Default `DISTANCE_MIN_POWER`. */
  minPower?: number;
}

export class LpbNoDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'LpbNoDataError';
  }
}

/** Which of a category's tables to use. A field left out is not constrained; `null` must match a blank one. */
export interface LpbTerrainSelector {
  subgroup?: string | null;
  climate?: string | null;
  terrain?: string | null;
}

export interface DistanceModel {
  /** The farthest distance the map holds, meters: the 95% radius plus 20%. */
  maxMeters: number;
  /** Probability beyond `maxMeters`, which is the rest of the world (ROW). */
  rowProbability: number;
  /** Chance that the subject is within `meters` of the last known point. */
  cdf(meters: number): number;
  /** Probability density by distance, per meter. */
  density(meters: number): number;
  /** Probability that the distance falls between two radii, in either order. */
  ringProbability(fromMeters: number, toMeters: number): number;
  /** Probability per square meter at a distance: the density over the circumference, so a far cell is not inflated. */
  areaDensity(meters: number): number;
}

function select(category: string, where: LpbTerrainSelector): LpbDistanceTable {
  const tables = lpbDistanceTables(category);
  const matching = tables.filter(
    (table) =>
      (where.subgroup === undefined || table.subgroup === where.subgroup) &&
      (where.climate === undefined || table.climate === where.climate) &&
      (where.terrain === undefined || table.terrain === where.terrain),
  );
  const label = `${category} ${JSON.stringify(where)}`;
  if (matching.length === 0) throw new LpbNoDataError(`No distance table for ${label}`);
  if (matching.length > 1) throw new LpbNoDataError(`The selector matches more than one distance table for ${label}`);
  const [table] = matching;
  if (!table) throw new LpbNoDataError(`No distance table for ${label}`);
  return table;
}

function percentilesOf(table: LpbDistanceTable, label: string): [number, number, number, number] {
  const { p25, p50, p75, p95 } = table;
  if (p25 === null || p50 === null || p75 === null || p95 === null) {
    throw new LpbNoDataError(`The book leaves a percentile blank for ${label}`);
  }
  if (!(p25 > 0 && p25 < p50 && p50 < p75 && p75 < p95)) {
    throw new LpbNoDataError(`The percentiles do not rise for ${label}`);
  }
  return [p25 * 1000, p50 * 1000, p75 * 1000, p95 * 1000];
}

/**
 * The distance model of a category on a ground: the CDF is a monotone cubic through the book's 25/50/75/95% points on
 * the log of the distance, so it returns them exactly. Below 25% it is a power law that starts at zero and meets the
 * curve with the same slope; beyond 95% an exponential tail continues the density and would hold the book's last 5%,
 * cut at the map edge (95% radius plus 20%). What the tail leaves is ROW.
 */
export function distanceModel(category: string, where: LpbTerrainSelector, tuning: DistanceTuning = {}): DistanceModel {
  const table = select(category, where);
  const [r25, r50, r75, r95] = percentilesOf(table, `${category} ${JSON.stringify(where)}`);
  // Hold the end slopes off zero: a flat end would pile the mass at the center (power) or stretch the tail (decay).
  const curve = monotoneCurve([Math.log(r25), Math.log(r50), Math.log(r75), Math.log(r95)], [0.25, 0.5, 0.75, 0.95], {
    minFirstSlope: (tuning.minPower ?? DISTANCE_MIN_POWER) * 0.25,
    minLastSlope: 0.05,
  });
  const { firstSlope, lastSlope } = curve;
  const power = firstSlope / 0.25;
  const densityAtP95 = lastSlope / r95;
  const decay = densityAtP95 / BEYOND_P95;
  const maxMeters = r95 * (1 + (tuning.reachMargin ?? MAP_REACH_BEYOND_P95 - 1));

  function cdfInside(meters: number): number {
    if (meters <= 0) return 0;
    if (meters < r25) return 0.25 * (meters / r25) ** power;
    if (meters <= r95) return curve.value(Math.log(meters));
    return 0.95 + BEYOND_P95 * (1 - Math.exp(-decay * (meters - r95)));
  }

  function cdf(meters: number): number {
    return cdfInside(Math.min(meters, maxMeters));
  }

  function density(meters: number): number {
    if (meters <= 0 || meters > maxMeters) return 0;
    if (meters < r25) return (0.25 * power * (meters / r25) ** power) / meters;
    if (meters <= r95) return (meters === r95 ? lastSlope : curve.slope(Math.log(meters))) / meters;
    return BEYOND_P95 * decay * Math.exp(-decay * (meters - r95));
  }

  return {
    maxMeters,
    rowProbability: 1 - cdf(maxMeters),
    cdf,
    density,
    ringProbability: (from, to) => Math.abs(cdf(to) - cdf(from)),
    areaDensity: (meters) => (meters > 0 ? density(meters) / (2 * Math.PI * meters) : 0),
  };
}

/** All four percentiles are there and rise (the book's "0.0 km" 25% of a day climber cannot be modelled). */
export function isComplete(table: LpbDistanceTable): boolean {
  const { p25, p50, p75, p95 } = table;
  return p25 !== null && p50 !== null && p75 !== null && p95 !== null && p25 > 0 && p25 < p50 && p50 < p75 && p75 < p95;
}

/** What the missing person's `terrainType` means in the book's two columns. 'urban' has no terrain column. */
function bookGround(terrainType: string | null): { climate: string; terrain: string | null } | null {
  if (terrainType === 'urban') return { climate: 'urban', terrain: null };
  const match = /^(temperate|dry)-(mountain|flat)$/.exec(terrainType ?? '');
  return match?.[1] && match[2] ? { climate: match[1], terrain: match[2] } : null;
}

/**
 * How the table relates to what the commander said about the ground: `exact` is the table of that ground,
 * `replaced` a table of another ground because the book has none for it, `default` is when no ground was given.
 */
export type TableSelection = 'exact' | 'replaced' | 'default';
/** How well the table's climate and ground suit Israel. A rating of ours, not the book's (decision 107). */
export type IsraelFit = 'strong' | 'medium' | 'weak';

/** Our rating: the table of the ground the commander named is strong, a replacement is weak, no ground is medium. */
export const ISRAEL_FIT_OF: Record<TableSelection, IsraelFit> = {
  exact: 'strong',
  replaced: 'weak',
  default: 'medium',
};

/**
 * The distance table to use for a category and the commander's terrain type: the one for that ground when the book has
 * it with all four percentiles, else the temperate table of the same kind of terrain (or the first complete table of
 * the category). Null when the book has no complete distance table for the category; that is then missing input, not
 * a guess. `selector` picks exactly this table in `distanceModel`.
 */
export function selectDistanceTable(
  category: string,
  terrainType: string | null,
): {
  table: LpbDistanceTable;
  selector: LpbTerrainSelector;
  selection: TableSelection;
  /** The book's column the commander's terrain type stands for; null when no ground was given. */
  requested: { climate: string; terrain: string | null } | null;
} | null {
  const complete = lpbDistanceTables(category).filter(isComplete);
  const ground = bookGround(terrainType);
  const flatLike = (table: LpbDistanceTable) => table.terrain === 'flat' || table.terrain === 'non-mountain';
  const sameTerrain = (table: LpbDistanceTable) =>
    ground?.terrain === 'flat' ? flatLike(table) : table.terrain === ground?.terrain;
  const table =
    complete.find((t) => ground && t.climate === ground.climate && sameTerrain(t)) ??
    complete.find((t) => t.climate === 'temperate' && ground && sameTerrain(t)) ??
    complete.find((t) => t.climate === 'temperate') ??
    complete[0];
  if (!table) return null;
  const exact = !!ground && table.climate === ground.climate && sameTerrain(table);
  const selection: TableSelection = !ground ? 'default' : exact ? 'exact' : 'replaced';
  return {
    table,
    selector: { subgroup: table.subgroup, climate: table.climate, terrain: table.terrain },
    selection,
    requested: ground,
  };
}

export function distanceDensity(category: string, where: LpbTerrainSelector, meters: number): number {
  return distanceModel(category, where).density(meters);
}

export function ringProbability(
  category: string,
  where: LpbTerrainSelector,
  fromMeters: number,
  toMeters: number,
): number {
  return distanceModel(category, where).ringProbability(fromMeters, toMeters);
}
