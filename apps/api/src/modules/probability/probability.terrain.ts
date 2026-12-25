import type { Db } from '../../db';
import type { TerrainPoint } from '../terrain';
import type { CellTerrain } from './probability.compute';
import { terrainFeatureWeights } from './features';

/** The terrain weight of each cell of the grid, from the layers loaded for the mission (#858, #860). */
export async function featureWeightsOf(
  db: Db,
  categoryId: string,
  points: TerrainPoint[],
  cellRadiusMeters: number,
): Promise<CellTerrain> {
  const { cellWeights, weights, layers } = await terrainFeatureWeights(db, categoryId, points, { cellRadiusMeters });
  return { cellWeights, weights, layers };
}
