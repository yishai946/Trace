import { and, desc, eq, isNotNull, sql } from 'drizzle-orm';
import { missions, probabilityMaps } from '../../db/schema';
import type { ServiceDeps } from '../serviceDeps';
import { inputsKeyOf, missingOf, onlyTimePassed, readInputs } from './probability.inputs';
import { requestProbability } from './probability.request';

/** How often the safety scan runs while the server is up. */
export const RECONCILE_EVERY_MS = 5 * 60 * 1000;

async function latestOf(deps: ServiceDeps, missionId: string, status: 'ready' | 'failed') {
  const [row] = await deps.db
    .select({
      inputsKey: probabilityMaps.inputsKey,
      version: probabilityMaps.version,
      createdAt: probabilityMaps.createdAt,
    })
    .from(probabilityMaps)
    .where(and(eq(probabilityMaps.missionId, missionId), eq(probabilityMaps.status, status)))
    .orderBy(desc(probabilityMaps.version))
    .limit(1);
  return row ?? null;
}

/** True when the mission has what a map needs, but no map (or failure) stands for its current inputs. */
async function lacksMap(deps: ServiceDeps, missionId: string): Promise<boolean> {
  const inputs = await readInputs(deps.db, missionId);
  if (!inputs || inputs.ended || missingOf(inputs).length > 0) return false;
  const key = inputsKeyOf(inputs);
  const [ready, failed] = await Promise.all([latestOf(deps, missionId, 'ready'), latestOf(deps, missionId, 'failed')]);
  if (ready?.inputsKey === key) return false;
  // A map the time limit still cuts is `refreshTimeLimitedMaps`'s to make again; one past it stays as it is.
  if (ready && (await onlyTimePassed(deps.db, missionId, ready))) return false;
  // A recorded failure of these very inputs is the answer; trying again would only add one more failure.
  return !(failed && failed.inputsKey === key && failed.version > (ready?.version ?? 0));
}

/**
 * Asks again for the map of every active mission that has its LKP and category but no map for its current inputs: the
 * request was lost (a restart killed the job, or the terrain finished while the server stopped), or the inputs changed
 * in a release (the ground now inferred from the LKP, decision 127). Nothing else would ever start it again, and the
 * commander would see "computing" for good. Returns how many missions it asked for.
 */
export async function requestMissingMaps(deps: ServiceDeps): Promise<number> {
  const rows = await deps.db
    .select({ id: missions.id })
    .from(missions)
    .where(and(sql`${missions.status}::text not like 'ended%'`, isNotNull(missions.lpbCategory)));
  let asked = 0;
  for (const { id } of rows) {
    try {
      if (!(await lacksMap(deps, id))) continue;
      deps.log.warn({ missionId: id }, 'A mission has no probability map for its inputs: asking for it');
      await requestProbability(deps, id);
      asked += 1;
    } catch (error) {
      deps.log.warn({ err: error, missionId: id }, 'The probability map could not be checked');
    }
  }
  return asked;
}
