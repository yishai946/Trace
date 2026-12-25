import type { CellFeatures, FeatureDistances, LandCoverClass } from '@trace/domain';

/** What a made-up landscape says about one spot, in meters east (x) and north (y) of the last known point. */
export interface Spot {
  distances: FeatureDistances | null;
  inSea: boolean | null;
  landCover: LandCoverClass | null;
  slopeDeg: number | null;
}

export type Landscape = (x: number, y: number) => Spot;

/** A person's position to search around, a report that adds a clue, and the searching that has already been done. */
export interface Scenario {
  id: string;
  title: string;
  /** What the landscape stands for, for the report. */
  description: string;
  lkp: [number, number];
  categoryId: string;
  terrainType: string | null;
  landscape: Landscape;
  clues: { source: 'self' | 'witness'; x: number; y: number }[];
  /** The area each searcher has covered of a cell centered at x, y, as a share of its area, one entry per searcher. */
  searched: (x: number, y: number) => number[];
}

/** A value between 0 and 1 that is the same for the same cell and seed every run. */
function hash(ix: number, iy: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed + 1, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const smooth = (t: number): number => t * t * (3 - 2 * t);

/** Smooth noise between 0 and 1 whose features are about `scale` meters across. */
export function noise(x: number, y: number, scale: number, seed: number): number {
  const gx = x / scale;
  const gy = y / scale;
  const ix = Math.floor(gx);
  const iy = Math.floor(gy);
  const fx = smooth(gx - ix);
  const fy = smooth(gy - iy);
  const top = hash(ix, iy, seed) * (1 - fx) + hash(ix + 1, iy, seed) * fx;
  const bottom = hash(ix, iy + 1, seed) * (1 - fx) + hash(ix + 1, iy + 1, seed) * fx;
  return top * (1 - fy) + bottom * fy;
}

/** Meters to the nearest line of a family of parallel lines `spacing` apart, one of them through `offset`. */
export function gridLineDistance(value: number, spacing: number, offset = 0): number {
  const rest = (((value - offset) % spacing) + spacing) % spacing;
  return Math.min(rest, spacing - rest);
}

/** Meters from a spot to the nearest of several wavy lines y = base + amplitude sin(x / wave), roughly. */
export function wavyLineDistance(x: number, y: number, base: number, amplitude: number, wave: number): number {
  const lineY = base + amplitude * Math.sin(x / wave);
  const slope = (amplitude / wave) * Math.cos(x / wave);
  return Math.abs(y - lineY) / Math.sqrt(1 + slope ** 2);
}

/** Whether a lattice of `spacing` meters has a building at the lattice point near the spot, and how far it is. */
export function buildingDistance(x: number, y: number, spacing: number, density: number, seed: number): number {
  const ix = Math.round(x / spacing);
  const iy = Math.round(y / spacing);
  let nearest = Infinity;
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      if (hash(ix + dx, iy + dy, seed) >= density) continue;
      const distance = Math.hypot(x - (ix + dx) * spacing, y - (iy + dy) * spacing) - spacing * 0.25;
      nearest = Math.min(nearest, Math.max(0, distance));
    }
  }
  return nearest === Infinity ? 5 * spacing : nearest;
}

/** The six distances of a spot, with null for a layer the landscape does not have. */
export function distancesOf(partial: Partial<FeatureDistances>): FeatureDistances {
  return { road: null, trail: null, waterway: null, water: null, coastline: null, building: null, ...partial };
}

/** The part of a spot the cell features need at the middle of a cell. */
export function featuresOf(spot: Spot): CellFeatures {
  return {
    distances: spot.distances,
    inSea: spot.inSea,
    landCover: spot.landCover,
    slope: spot.slopeDeg === null ? null : { meanDeg: spot.slopeDeg, maxDeg: spot.slopeDeg },
  };
}
