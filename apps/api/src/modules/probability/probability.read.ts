import type { ProbabilityBasisResponse, ProbabilityResponse } from '@trace/schemas';
import { and, desc, eq } from 'drizzle-orm';
import type { Db } from '../../db';
import { probabilityCells, probabilityMaps } from '../../db/schema';
import { notFound } from '../../errors';
import { inputsKeyOf, missingOf, readInputs, type MissingInput } from './probability.inputs';
import { selectDistanceTable } from '@trace/domain';

async function latestMap(db: Db, missionId: string, status: 'ready' | 'failed') {
  const [map] = await db
    .select()
    .from(probabilityMaps)
    .where(and(eq(probabilityMaps.missionId, missionId), eq(probabilityMaps.status, status)))
    .orderBy(desc(probabilityMaps.version))
    .limit(1);
  return map ?? null;
}

/**
 * The latest probability map of a mission and how it stands (UC-S05). The latest `ready` version is always the one
 * shown; a newer failed attempt only changes the status to `not_updated`.
 */
export async function readProbability(db: Db, missionId: string): Promise<ProbabilityResponse> {
  const inputs = await readInputs(db, missionId);
  if (!inputs) throw notFound('Mission');
  const missing: MissingInput[] = missingOf(inputs);
  if (missing.length === 0 && inputs.categoryId && !selectDistanceTable(inputs.categoryId, inputs.terrainType)) {
    missing.push('distance_table');
  }
  const terrain = inputs.terrainStatus;
  if (missing.length > 0) return { status: 'missing_input', missing, terrain, map: null };
  const [ready, failed] = await Promise.all([latestMap(db, missionId, 'ready'), latestMap(db, missionId, 'failed')]);
  if (!ready) return { status: failed ? 'not_updated' : 'pending', missing, terrain, map: null };
  const cells = await db
    .select({
      q: probabilityCells.q,
      r: probabilityCells.r,
      p: probabilityCells.pCurrent,
      pInitial: probabilityCells.pInitial,
      weight: probabilityCells.weight,
    })
    .from(probabilityCells)
    .where(eq(probabilityCells.mapId, ready.id));
  const failedSince = failed !== null && failed.version > ready.version;
  const current = ready.inputsKey === inputsKeyOf(inputs);
  return {
    status: failedSince ? 'not_updated' : current ? 'ready' : 'pending',
    missing,
    terrain,
    map: {
      version: ready.version,
      createdAt: ready.createdAt.toISOString(),
      updatedAt: ready.updatedAt.toISOString(),
      origin: [ready.originLng, ready.originLat],
      cellSizeMeters: ready.cellSizeMeters,
      radius95Meters: ready.radius95Meters,
      rangeRadiusMeters: ready.rangeRadiusMeters,
      rowProbability: ready.rowCurrent,
      terrain: ready.terrain,
      cells,
      containment: ready.containment,
    },
  };
}

/** What the latest ready map was calculated from (UC-C24). */
export async function readBasis(db: Db, missionId: string): Promise<ProbabilityBasisResponse> {
  const inputs = await readInputs(db, missionId);
  if (!inputs) throw notFound('Mission');
  const map = await latestMap(db, missionId, 'ready');
  if (!map?.basis) throw notFound('Probability map');
  return { version: map.version, createdAt: map.createdAt.toISOString(), basis: map.basis };
}
