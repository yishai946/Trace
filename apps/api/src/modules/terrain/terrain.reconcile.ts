import { and, eq, isNull, or, sql } from 'drizzle-orm';
import { missions, terrainLeases } from '../../db/schema';
import type { ServiceDeps } from '../serviceDeps';
import { requestTerrainForMission } from './terrain.mission';

/** A failed load is tried again once it has been quiet this long, so a public server that is rate limiting is not hit again at once. */
export const FAILED_RETRY_AFTER_MS = 15 * 60 * 1000;
/** A load that stays `pending` this long was lost (a deploy killed its job): it is queued again. */
export const PENDING_STALE_AFTER_MS = 2 * 60 * 60 * 1000;

/**
 * Asks again for the terrain of every active mission that should have it and does not: it never was requested (a
 * mission opened before terrain loading existed), its load failed (the public servers answered 429 or 504 and the
 * job's own retries ran out), or its job was lost. The load itself recalculates the map when it succeeds. Returns how
 * many missions it asked for.
 */
export async function requestMissingTerrain(deps: ServiceDeps, now = new Date()): Promise<number> {
  const failedBefore = new Date(now.getTime() - FAILED_RETRY_AFTER_MS);
  const pendingBefore = new Date(now.getTime() - PENDING_STALE_AFTER_MS);
  const rows = await deps.db
    .select({ id: missions.id })
    .from(missions)
    .leftJoin(terrainLeases, eq(terrainLeases.missionId, missions.id))
    .where(
      and(
        sql`${missions.status}::text not like 'ended%'`,
        or(
          isNull(terrainLeases.missionId),
          and(eq(terrainLeases.status, 'failed'), sql`${terrainLeases.updatedAt} < ${failedBefore}`),
          and(eq(terrainLeases.status, 'pending'), sql`${terrainLeases.updatedAt} < ${pendingBefore}`),
        ),
      ),
    );
  let asked = 0;
  for (const { id } of rows) {
    deps.log.warn({ missionId: id }, 'A mission has no terrain: asking for it');
    await requestTerrainForMission(deps, id);
    asked += 1;
  }
  return asked;
}
