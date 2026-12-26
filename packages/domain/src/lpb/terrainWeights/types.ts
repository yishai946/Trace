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

/** The land cover classes of ESA WorldCover, by name (the same names as `LandCover` in `@trace/geo`). */
export type LandCoverClass =
  'tree' | 'shrub' | 'grass' | 'crop' | 'built' | 'bare' | 'snow' | 'water' | 'wetland' | 'mangrove' | 'moss';

/** Steepness of a cell in degrees from the horizontal: the mean of the points sampled in it, and the steepest. */
export interface CellSlope {
  meanDeg: number;
  maxDeg: number;
}

/**
 * What the terrain layers say about one cell. Every part is null where that layer was not loaded for the search's area
 * (`distances`: OpenStreetMap, `landCover` and `slope`: the raster layers), and the cell is then weighed without it.
 */
export interface CellFeatures {
  distances: FeatureDistances | null;
  /** True where the cell lies in the sea, false on land, null where unknown. */
  inSea: boolean | null;
  landCover: LandCoverClass | null;
  slope: CellSlope | null;
}

/**
 * The ground of a cell for the purpose of weighting: a place class, `ground` for land that no mapped feature marks (it
 * stands for every class this data cannot tell apart), `blocked` for the sea or a water body, `unknown` where there is
 * no terrain data.
 */
export type CellGround = LandGround | 'blocked' | 'unknown';

/**
 * The land grounds a cell can have. `shrub` is the land cover class that stands for the book's brush and scrub together,
 * which satellite cover cannot tell apart; the other names are the book's.
 */
export const LAND_GROUNDS = [
  'structure',
  'road',
  'linear',
  'drainage',
  'water',
  'woods',
  'shrub',
  'field',
  'rock',
  'ground',
] as const;

export type LandGround = (typeof LAND_GROUNDS)[number];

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
