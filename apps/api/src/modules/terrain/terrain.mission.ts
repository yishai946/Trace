import { lpbRadius95Km } from '@trace/domain';
import { PointGeometry, PolygonGeometry, type TerrainStatus } from '@trace/schemas';
import type { LngLat } from '@trace/geo';
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { Db } from '../../db';
import { missionEnded } from '../../errors';
import { asGeoJson } from '../../db/geometry';
import { lkpPoints, missions, polygons } from '../../db/schema';
import type { ServiceDeps } from '../serviceDeps';
import { boxOf, findLease, releaseMissionTerrain, setLeaseStatus } from './terrain.lease';
import { requestMissionTerrain } from './terrain.onDemand';

/**
 * The radius used while the missing person has no category (the LPB tables, #583; with one, `radiusOfCategory` is used). It is the widest the book
 * gives for the hiker categories, so it errs towards loading more rather than leaving a gap; it costs about 25 MB of
 * raster for a mission (a box of about 75 by 75 km).
 */
export const DEFAULT_RADIUS95_METERS = 25_000;

/** The map reaches 20% beyond the book's 95% distance (decision 2 in #582), so the terrain must too. */
const BEYOND_BOOK = 1.2;

/** The radius of the area to load: the category's 95% distance plus the 20%, or the default without a category. */
export function radiusOfCategory(categoryId: string | null): number {
  const km = categoryId ? lpbRadius95Km(categoryId) : null;
  return km === null ? DEFAULT_RADIUS95_METERS : Math.round(km * 1000 * BEYOND_BOOK);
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

/** Whether the mission's terrain is there: `none` before it was ever requested (or after the mission ended). */
export async function terrainStatusOf(db: Db, missionId: string): Promise<TerrainStatus> {
  const lease = await findLease(db, missionId);
  if (!lease) return { status: 'none', error: null };
  return { status: lease.status, error: lease.status === 'failed' ? lease.error : null };
}
