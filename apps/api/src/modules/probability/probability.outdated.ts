import { and, eq, sql } from 'drizzle-orm';
import { missions, probabilityMaps } from '../../db/schema';
import type { ServiceDeps } from '../serviceDeps';
import { PARAMETERS_VERSION } from './probability.basis';
import { refreshProbability } from './probability.service';

/**
 * Makes again the map of every active mission whose latest map was calculated with older parameters (decision 125:
 * the transition zone, for one), so a release that changes the calculation reaches missions that are already running.
 * The map's inputs are the same, so only `force` makes the calculation run. Returns how many missions it recalculated.
 */
export async function refreshOutdatedMaps(deps: ServiceDeps): Promise<number> {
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
        sql`coalesce(${probabilityMaps.basis}->>'parametersVersion', '') <> ${PARAMETERS_VERSION}`,
      ),
    );
  let done = 0;
  for (const { missionId } of rows) {
    try {
      if ((await refreshProbability(deps, missionId, { force: true })) === 'saved') done += 1;
    } catch (error) {
      log.warn({ err: error, missionId }, 'An outdated probability map could not be made again');
    }
  }
  return done;
}
