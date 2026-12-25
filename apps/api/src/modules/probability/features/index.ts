import {
  featureWeight,
  groundOfCell,
  slopeWeight,
  terrainWeights,
  type CellFeatures,
  type CellGround,
  type TerrainWeightOptions,
  type TerrainWeights,
} from '@trace/domain';
import type { Db } from '../../../db';
import type { TerrainPoint } from '../../terrain';
import { cellFeaturesAtPoints, type CellSampling } from './cellFeatures';

export { cellFeaturesAtPoints, coverOf, samplesOf, slopeOf, type CellSampling } from './cellFeatures';

export interface TerrainFeatureWeights {
  /** The multiplier of each ground, with the cases and the book page behind it, for the tooltip. */
  weights: TerrainWeights;
  /** The ground of each point, in the order given. */
  grounds: CellGround[];
  /** The steepness weight of each point, 1 where there is no slope data (the tooltip says so). */
  slopeWeights: number[];
  /** The weight of each point, in the order given: its ground's multiplier times its slope weight. */
  cellWeights: number[];
  /** Whether the slope and land cover layers were loaded for any of the points. */
  layers: { slope: boolean; landCover: boolean };
}

/**
 * The terrain weight of every cell, from what the layers say about each (`CellFeatures`): the multipliers from the
 * book's find-location table set against the share of each ground in the area, then the steepness. A cell whose
 * terrain data is missing weighs 1. It needs no database, so a sensitivity run can feed it its own landscape (#601).
 */
export function weightsOfFeatures(
  categoryId: string,
  features: readonly CellFeatures[],
  options: TerrainWeightOptions = {},
): TerrainFeatureWeights {
  const landCover = features.some((cell) => cell.landCover !== null);
  // Where the cover layer is loaded for some points but not others (the area crosses the edge of what was imported), a
  // cell without cover cannot be told from open ground: it weighs 1 and stays out of the local shares.
  const grounds = features.map((cell) => {
    const ground = groundOfCell(cell, options.parameters);
    return landCover && cell.landCover === null && ground === 'ground' ? 'unknown' : ground;
  });
  const weights = terrainWeights(categoryId, grounds, { ...options, landCover });
  const slopeWeights = features.map((cell) => slopeWeight(categoryId, cell.slope, options.parameters));
  return {
    weights,
    grounds,
    slopeWeights,
    cellWeights: grounds.map((ground, index) => featureWeight(weights, ground) * (slopeWeights[index] ?? 1)),
    layers: { slope: features.some((cell) => cell.slope !== null), landCover },
  };
}

/**
 * The terrain weight of every cell of a search for a category: the features of all the points in a few spatial
 * queries (`cellFeaturesAtPoints`), then `weightsOfFeatures`.
 */
export async function terrainFeatureWeights(
  db: Db,
  categoryId: string,
  points: readonly TerrainPoint[],
  options: TerrainWeightOptions & CellSampling = {},
): Promise<TerrainFeatureWeights> {
  return weightsOfFeatures(categoryId, await cellFeaturesAtPoints(db, points, options), options);
}
