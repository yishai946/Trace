import { and, eq, sql } from 'drizzle-orm';
import { missions, probabilityMaps } from '../../db/schema';
import type { ServiceDeps } from '../serviceDeps';
import { refreshProbability } from './probability.service';

/**
 * Lets the map follow the clock (decision 132): for every active mission whose latest map is still cut by the time
 * limit, asks for a refresh. The refresh makes a new version only when the limit has moved by a step (the inputs key),
 * and otherwise only brings the searched coverage up to date, so a run that finds nothing new costs a read per
 * mission. A map whose limit passed the range is not asked again. Returns how many missions got a new version.
 */
export async function refreshTimeLimitedMaps(deps: ServiceDeps): Promise<number> {
  const { db, log } = deps;
  const rows = await db
    .select({ missionId: missions.id })
    .from(missions)
    .innerJoin(probabilityMaps, eq(probabilityMaps.missionId, missions.id))
    .where(
      and(
        sql`${missions.status}::text not like 'ended%'`,
        eq(probabilityMaps.status, 'ready'),
        sql`${probabilityMaps.version} = (select max(version) from probability_maps m where m.mission_id = ${missions.id} and m.status = 'ready')`,
        sql`${probabilityMaps.basis}->'timeLimit'->>'active' = 'true'`,
      ),
    );
  let done = 0;
  for (const { missionId } of rows) {
    try {
      if ((await refreshProbability(deps, missionId)) === 'saved') done += 1;
    } catch (error) {
      log.warn({ err: error, missionId }, 'A time-limited probability map could not be refreshed');
    }
  }
  return done;
}
