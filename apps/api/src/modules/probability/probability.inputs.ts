import { PointGeometry } from '@trace/schemas';
import type { LngLat } from '@trace/geo';
import { desc, eq } from 'drizzle-orm';
import type { Db, Tx } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { lkpPoints, missions } from '../../db/schema';
import { terrainStatusOf } from '../terrain/terrain.mission';

export type MissingInput = 'lkp' | 'category' | 'distance_table';

/** What the map is calculated from. */
export interface ProbabilityInputs {
  ended: boolean;
  lkp: { id: string; position: LngLat; observedAt: Date } | null;
  categoryId: string | null;
  terrainType: string | null;
  terrainStatus: 'none' | 'pending' | 'ready' | 'failed';
}

export async function readInputs(db: Db | Tx, missionId: string): Promise<ProbabilityInputs | null> {
  const [mission] = await db
    .select({ status: missions.status, category: missions.lpbCategory, terrainType: missions.terrainType })
    .from(missions)
    .where(eq(missions.id, missionId));
  if (!mission) return null;
  const [lkp] = await db
    .select({ id: lkpPoints.id, position: asGeoJson(lkpPoints.position), observedAt: lkpPoints.observedAt })
    .from(lkpPoints)
    .where(eq(lkpPoints.missionId, missionId))
    .orderBy(desc(lkpPoints.createdAt))
    .limit(1);
  return {
    ended: mission.status.startsWith('ended'),
    lkp: lkp
      ? { id: lkp.id, position: PointGeometry.parse(JSON.parse(lkp.position)).coordinates, observedAt: lkp.observedAt }
      : null,
    categoryId: mission.category,
    terrainType: mission.terrainType,
    terrainStatus: (await terrainStatusOf(db, missionId)).status,
  };
}

/** Which inputs a map cannot be made without. The distance table is checked by the calculation itself. */
export function missingOf(inputs: ProbabilityInputs): MissingInput[] {
  return [...(inputs.lkp ? [] : (['lkp'] as const)), ...(inputs.categoryId ? [] : (['category'] as const))];
}

/** A change of any of these makes the stored map out of date. Experience and mobility are not among them. */
export function inputsKeyOf(inputs: ProbabilityInputs): string {
  const terrain = inputs.terrainStatus === 'ready' ? 'terrain' : 'no-terrain';
  return [inputs.lkp?.id, inputs.lkp?.position.join(','), inputs.categoryId, inputs.terrainType, terrain].join('|');
}
