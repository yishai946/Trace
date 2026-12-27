import { groundSamplePoints, inferGroundType, type InferredGround } from '@trace/domain';
import { PointGeometry } from '@trace/schemas';
import type { LngLat } from '@trace/geo';
import { desc, eq } from 'drizzle-orm';
import type { Db, Tx } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { lkpPoints } from '../../db/schema';
import { terrainAtPoints } from './terrain.service';
import { terrainStatusOf } from './terrain.mission';

/**
 * The ground of a mission worked out from its last known point and the terrain around it (decision 127). Null without
 * an LKP, while the terrain is not loaded, or when it says too little.
 */
export async function inferredGround(db: Db | Tx, missionId: string): Promise<InferredGround | null> {
  if ((await terrainStatusOf(db, missionId)).status !== 'ready') return null;
  const [lkp] = await db
    .select({ position: asGeoJson(lkpPoints.position) })
    .from(lkpPoints)
    .where(eq(lkpPoints.missionId, missionId))
    .orderBy(desc(lkpPoints.createdAt))
    .limit(1);
  if (!lkp) return null;
  const [lng = 0, lat = 0] = PointGeometry.parse(JSON.parse(lkp.position)).coordinates;
  return inferredGroundAt(db, [lng, lat]);
}

/**
 * The ground around a point, from the terrain that is stored. An admin asks it before the mission exists, so it
 * reads whatever is loaded (the terrain of the mission is requested only when it is created): null where none is.
 */
export async function inferredGroundAt(db: Db | Tx, center: LngLat): Promise<InferredGround | null> {
  const samples = await terrainAtPoints(db, groundSamplePoints(center));
  return inferGroundType(center, samples);
}
