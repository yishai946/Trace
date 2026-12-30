import { lpbRadius95Km } from '@trace/domain';
import { PointGeometry, PolygonGeometry, type TerrainStatus } from '@trace/schemas';
import type { GeoBbox, LngLat } from '@trace/geo';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { Db, Tx } from '../../db';
import { missionEnded } from '../../errors';
import { asGeoJson } from '../../db/geometry';
import { lkpPoints, missions, polygons } from '../../db/schema';
import type { ServiceDeps } from '../serviceDeps';
import { boxOf, findLease, releaseMissionTerrain, setLeaseStatus } from './terrain.lease';
import { requestMissionTerrain } from './terrain.onDemand';

/**
 * The radius used while the missing person has no category (the LPB tables, #583; with one, `radiusOfCategory` is used).
 * It is the widest the book gives for the hiker categories; what is loaded stops at `TERRAIN_REACH_MAX_METERS`.
 */
export const DEFAULT_RADIUS95_METERS = 25_000;

/**
 * The radius of the area to load: the category's 95% distance, or the default without a category. `terrainAreaFor`
 * adds the 20% the map shows beyond the book (decision 2 in #582) and limits the reach.
 */
export function radiusOfCategory(categoryId: string | null): number {
  const km = categoryId ? lpbRadius95Km(categoryId) : null;
  return km === null ? DEFAULT_RADIUS95_METERS : Math.round(km * 1000);
}

const parsePoint = (json: string): LngLat => {
  const [lng = 0, lat = 0] = PointGeometry.parse(JSON.parse(json)).coordinates;
  return [lng, lat];
};

async function missionNeed(db: Db, missionId: string) {
  const [lkp] = await db
    .select({ position: asGeoJson(lkpPoints.position) })
    .from(lkpPoints)
    .where(eq(lkpPoints.missionId, missionId))
    .orderBy(desc(lkpPoints.createdAt))
    .limit(1);
  const [mission] = await db
    .select({ rally: asGeoJson(missions.rallyPoint), category: missions.lpbCategory })
    .from(missions)
    .where(eq(missions.id, missionId));
  if (!mission) return null;
  const rows = await db
    .select({ geometry: asGeoJson(polygons.geometry) })
    .from(polygons)
    .where(and(eq(polygons.missionId, missionId), isNull(polygons.deletedAt)));
  const rings = rows.map((row) =>
    PolygonGeometry.parse(JSON.parse(row.geometry)).coordinates.flatMap((ring) =>
      ring.map(([lng = 0, lat = 0]): LngLat => [lng, lat]),
    ),
  );
  return {
    center: parsePoint(lkp?.position ?? mission.rally),
    radius95Meters: radiusOfCategory(mission.category),
    polygons: rings,
  };
}

async function markNotQueued(db: Db, missionId: string, error: unknown): Promise<void> {
  const lease = await findLease(db, missionId).catch(() => null);
  if (!lease) return;
  const reason = `Loading could not be queued: ${error instanceof Error ? error.message : String(error)}`;
  await setLeaseStatus(db, missionId, boxOf(lease), { status: 'failed', error: reason }).catch(() => undefined);
}

/**
 * Makes sure the terrain of a mission's area gets loaded: after the mission is created, the LKP changes, or a search
 * area is drawn or edited. Loading runs in the background (`terrainScheduler`); this only records the need and queues
 * the work. It never fails the caller: the mission works without terrain, which the status then reports as missing.
 */
export async function requestTerrainForMission(deps: ServiceDeps, missionId: string): Promise<void> {
  try {
    const need = await missionNeed(deps.db, missionId);
    if (!need) return;
    const { loadNeeded } = await requestMissionTerrain(deps.db, missionId, need);
    if (loadNeeded) await deps.terrainScheduler?.schedule(missionId);
  } catch (error) {
    deps.log.warn({ err: error, missionId }, 'The terrain of the mission could not be requested');
    // Nothing is queued, so say so instead of staying `pending` for ever; the commander can retry.
    await markNotQueued(deps.db, missionId, error);
  }
}

/** Tries again after a failed load. An ended mission is read-only (decision 52), and its terrain is gone. */
export async function retryMissionTerrain(deps: ServiceDeps, missionId: string): Promise<TerrainStatus> {
  const [mission] = await deps.db.select({ status: missions.status }).from(missions).where(eq(missions.id, missionId));
  if (mission && mission.status.startsWith('ended'))
    throw missionEnded('The terrain of an ended mission is not loaded');
  await requestTerrainForMission(deps, missionId);
  return terrainStatusOf(deps.db, missionId);
}

/** The mission ended: its terrain is deleted unless another active mission needs it. Never fails the caller. */
export async function releaseTerrainOfMission(deps: ServiceDeps, missionId: string): Promise<void> {
  try {
    await releaseMissionTerrain(deps.db, missionId);
  } catch (error) {
    deps.log.warn({ err: error, missionId }, 'The terrain of the mission could not be released');
  }
}

/** The box whose terrain is loaded for the mission, or null while it is loading, after a failure or when there is none. */
export async function loadedTerrainBox(db: Db | Tx, missionId: string): Promise<GeoBbox | null> {
  const lease = await findLease(db, missionId);
  return lease?.status === 'ready' ? boxOf(lease) : null;
}

/** Whether the mission's terrain is there: `none` before it was ever requested (or after the mission ended). */
export async function terrainStatusOf(db: Db | Tx, missionId: string): Promise<TerrainStatus> {
  const lease = await findLease(db, missionId);
  if (!lease) return { status: 'none', error: null };
  return { status: lease.status, error: lease.status === 'failed' ? lease.error : null };
}
