/**
 * Parameters of the terrain weights that are ours, not the book's. Each carries its reason, which the tooltip shows as
 * "our estimate". They are tuning values for V1 and are meant to be checked against real searches.
 */
export const TERRAIN_PARAMETERS = {
  /** A cell is "at" a road, trail, stream, building or shore when the feature is this close to its middle (m). */
  nearMeters: 30,
  /** Cases at which a book table counts for half: with `n` cases a multiplier moves `n / (n + this)` of the way from 1. */
  halfWeightCases: 20,
  /** A multiplier never goes above this or below its inverse, however rare the ground is locally. */
  maxMultiplier: 5,
  /** A category counts as drawn to water when the book finds at least this share (0-1) of its cases there. */
  drawnToWaterShare: 0.25,
  /** Weight of a cell inside water for a category drawn to water. */
  waterMarginWeight: 0.1,
  /** Up to this mean slope (degrees) the ground does not slow anyone. */
  gentleSlopeDeg: 20,
  /** From this mean slope the ground is a barrier: nobody is on it. The weight falls straight from 1 at the gentle slope. */
  barrierSlopeDeg: 45,
  /** A cell with a point this steep holds a cliff face: its weight is cut by the factor below. */
  cliffDeg: 60,
  cliffFactor: 0.5,
} as const;

/** The tunable values of the terrain weights, so a sensitivity run can move one at a time (#601). */
export type TerrainParameters = Record<keyof typeof TERRAIN_PARAMETERS, number>;

/** Categories for whom steepness is no obstacle, so the slope never weighs on them. */
export const SLOPE_IGNORED_BY: readonly string[] = ['climber'];

export const PARAMETER_REASONS = {
  nearMeters: 'Probability cells are tens of metres wide; a feature within 30 m of the middle marks the cell.',
  halfWeightCases:
    'Half of the book columns rest on 17 cases or fewer; few cases must pull the multiplier toward 1 (decision in #582).',
  maxMultiplier: 'A cap so a rare kind of ground cannot take over a ring (decision in #582).',
  drawnToWaterShare: 'Categories that the book finds mostly at water keep a thin weight in water.',
  waterMarginWeight:
    'The sea and water bodies are blocked, with a thin margin where the book finds the category at water.',
} as const;
