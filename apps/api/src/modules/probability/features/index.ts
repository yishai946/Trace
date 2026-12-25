import {
  featureWeight,
  groundOfCell,
  terrainWeights,
  type CellFeatures,
  type CellGround,
  type TerrainWeightOptions,
  type TerrainWeights,
} from '@trace/domain';
import type { Db } from '../../../db';
import { distancesToTerrainAtPoints, type TerrainPoint } from '../../terrain';
import { seaAtPoints } from '../../terrain/terrain.sea';

/** What the OSM layers say about each point, in the order given: the distances to each feature and whether it is sea. */
export async function cellFeaturesAtPoints(db: Db, points: readonly TerrainPoint[]): Promise<CellFeatures[]> {
  const [distances, sea] = await Promise.all([distancesToTerrainAtPoints(db, points), seaAtPoints(db, points)]);
  return points.map((_, index) => ({ distances: distances[index] ?? null, inSea: sea[index] ?? null }));
}

export interface TerrainFeatureWeights {
  /** The multiplier of each ground, with the cases and the book page behind it, for the tooltip. */
  weights: TerrainWeights;
  /** The ground of each point, in the order given. */
  grounds: CellGround[];
  /** The weight of each point, in the order given: the multiplier of its ground (1 where its terrain is unknown). */
  cellWeights: number[];
}

/**
 * The terrain weight of every cell of a search for a category: one spatial query for all the points, then the
 * multipliers from the book's find-location table set against the share of each ground in the area. A cell whose
 * terrain data is missing weighs 1.
 */
export async function terrainFeatureWeights(
  db: Db,
  categoryId: string,
  points: readonly TerrainPoint[],
  options: TerrainWeightOptions = {},
): Promise<TerrainFeatureWeights> {
  const grounds = (await cellFeaturesAtPoints(db, points)).map(groundOfCell);
  const weights = terrainWeights(categoryId, grounds, options);
  return { weights, grounds, cellWeights: grounds.map((ground) => featureWeight(weights, ground)) };
}
