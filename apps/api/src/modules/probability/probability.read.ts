import {
  PointGeometry,
  ProbabilityBasis,
  type ProbabilityBasisResponse,
  type ProbabilityResponse,
} from '@trace/schemas';
import { and, desc, eq } from 'drizzle-orm';
import type { Db, Tx } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { missions, probabilityCells, probabilityMaps } from '../../db/schema';
import { notFound } from '../../errors';
import {
  inputsKeyOf,
  missingOf,
  onlyTimePassed,
  readInputs,
  type MissingInput,
  type ProbabilityInputs,
} from './probability.inputs';
import { selectDistanceTable } from '@trace/domain';
import { locatedOn } from './probability.located';

export async function latestMap(db: Db | Tx, missionId: string, status: 'ready' | 'failed') {
  const [map] = await db
    .select()
    .from(probabilityMaps)
    .where(and(eq(probabilityMaps.missionId, missionId), eq(probabilityMaps.status, status)))
    .orderBy(desc(probabilityMaps.version))
    .limit(1);
  return map ?? null;
}

/**
 * The latest ready map and its cells, seen at one moment: a newer version saved in between would otherwise have
 * already dropped them.
 */
function readyMapWithCells(db: Db, missionId: string) {
  return db.transaction(
    async (tx) => {
      const ready = await latestMap(tx, missionId, 'ready');
      if (!ready) return { ready, cells: [] };
      const cells = await tx
        .select({
          q: probabilityCells.q,
          r: probabilityCells.r,
          p: probabilityCells.pCurrent,
          pInitial: probabilityCells.pInitial,
          weight: probabilityCells.weight,
        })
        .from(probabilityCells)
        .where(eq(probabilityCells.mapId, ready.id));
      return { ready, cells };
    },
    { isolationLevel: 'repeatable read' },
  );
}

function missingNow(inputs: ProbabilityInputs): MissingInput[] {
  const missing: MissingInput[] = missingOf(inputs);
  if (missing.length === 0 && inputs.categoryId && !selectDistanceTable(inputs.categoryId, inputs.terrainType)) {
    missing.push('distance_table');
  }
  return missing;
}

/**
 * The latest probability map of a mission and how it stands (UC-S05). The latest `ready` version is always the one
 * shown; a newer failed attempt only changes the status to `not_updated`.
 */
export async function readProbability(db: Db, missionId: string): Promise<ProbabilityResponse> {
  const inputs = await readInputs(db, missionId);
  if (!inputs) throw notFound('Mission');
  const missing = missingNow(inputs);
  const terrain = inputs.terrainStatus;
  // An ended mission keeps the last map it had even if an input was cleared after it was made (decision 53).
  if (missing.length > 0 && !inputs.ended) return { status: 'missing_input', missing, terrain, map: null };
  const [{ ready, cells }, failed] = await Promise.all([
    readyMapWithCells(db, missionId),
    latestMap(db, missionId, 'failed'),
  ]);
  if (!ready && missing.length > 0) return { status: 'missing_input', missing, terrain, map: null };
  if (!ready) return { status: failed ? 'not_updated' : 'pending', missing, terrain, map: null };
  const failedSince = failed !== null && failed.version > ready.version;
  // An ended mission keeps its last map as it is (decision 53): nothing is calculated again, so it is never out of date.
  // Time alone does not make it out of date: the status is for a calculation that is on its way.
  const current =
    inputs.ended || ready.inputsKey === inputsKeyOf(inputs) || (await onlyTimePassed(db, missionId, ready));
  const located = await locatedOfEnded(db, missionId);
  return {
    status: failedSince && !inputs.ended ? 'not_updated' : current ? 'ready' : 'pending',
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
    ...(located ? { located } : {}),
  };
}

/** Where the missing person was located against the last map, for a mission that ended with "located" (#599). */
async function locatedOfEnded(db: Db, missionId: string): Promise<ProbabilityResponse['located']> {
  const [row] = await db
    .select({ status: missions.status, position: asGeoJson(missions.locatedPosition) })
    .from(missions)
    .where(eq(missions.id, missionId));
  if (row?.status !== 'ended_located' || !row.position) return undefined;
  const position = PointGeometry.parse(JSON.parse(row.position));
  const located = await locatedOn(db, missionId, position);
  return located ? { ...located, position: position.coordinates } : undefined;
}

/** What the latest ready map was calculated from (UC-C24). */
export async function readBasis(db: Db, missionId: string): Promise<ProbabilityBasisResponse> {
  const inputs = await readInputs(db, missionId);
  if (!inputs) throw notFound('Mission');
  const map = await latestMap(db, missionId, 'ready');
  if (!map?.basis) throw notFound('Probability map');
  return { version: map.version, createdAt: map.createdAt.toISOString(), basis: ProbabilityBasis.parse(map.basis) };
}
