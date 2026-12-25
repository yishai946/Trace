import type { LpbSource } from '../types';

/** The kinds of place the book sorts finds into (its "find location" tables). */
export const PLACE_CLASSES = [
  'structure',
  'road',
  'linear',
  'drainage',
  'water',
  'woods',
  'brush',
  'scrub',
  'field',
  'rock',
] as const;

export type PlaceClass = (typeof PLACE_CLASSES)[number];

/** Metres from a point to the nearest feature of each layer; null where the layer has no data. */
export interface FeatureDistances {
  road: number | null;
  trail: number | null;
  waterway: number | null;
  water: number | null;
  coastline: number | null;
  building: number | null;
}

/** What the terrain layers say about the middle of one cell. `distances` is null where the terrain was not loaded. */
export interface CellFeatures {
  distances: FeatureDistances | null;
  /** True where the cell lies in the sea, false on land, null where unknown. */
  inSea: boolean | null;
}

/**
 * The ground of a cell for the purpose of weighting: a place class, `ground` for land that no mapped feature marks (it
 * stands for every class this data cannot tell apart), `blocked` for the sea or a water body, `unknown` where there is
 * no terrain data.
 */
export type CellGround = PlaceClass | 'ground' | 'blocked' | 'unknown';

/** Where a number comes from, shown in the tooltip: the book (with its page) or our own estimate. */
export type ParameterOrigin = { kind: 'book'; source: LpbSource } | { kind: 'estimate'; reason: string };

export interface ClassWeight {
  multiplier: number;
  /** Share (0-1) of the book's finds at this kind of place; null where the book is blank or the class is pooled away. */
  bookShare: number | null;
  /** Share (0-1) of the local ground of this kind. */
  localShare: number;
}

export interface TerrainWeights {
  /** The multiplier of each ground of the area; `blocked` is 0 unless the category is drawn to water. */
  classes: Partial<Record<CellGround, ClassWeight>>;
  /** Cases behind the multipliers (the table's n); null when the book has no usable table for the category. */
  cases: number | null;
  /** The book table the shares come from; null when none was usable and every multiplier is 1. */
  origin: ParameterOrigin | null;
}
