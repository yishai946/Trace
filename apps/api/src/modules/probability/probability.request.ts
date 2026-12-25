import type { ServiceDeps } from '../serviceDeps';
import { missingOf, readInputs } from './probability.inputs';
import { recordFailure, refreshProbability } from './probability.service';

/**
 * Asks for a new version of the mission's probability map after its LKP, its profile or its terrain changed (UC-S05).
 * With the job queue the calculation runs in the background; without one (tests) it runs now. Never fails the caller:
 * the mission works without a map, which the map's status says.
 */
export async function requestProbability(deps: ServiceDeps, missionId: string): Promise<void> {
  try {
    if (deps.probabilityScheduler) await deps.probabilityScheduler.schedule(missionId);
    else await refreshProbability(deps, missionId);
  } catch (error) {
    deps.log.warn({ err: error, missionId }, 'The probability map could not be requested');
    // Nothing is queued, so say so on the map instead of leaving it pending until the next change.
    const inputs = await readInputs(deps.db, missionId).catch(() => null);
    if (inputs && !inputs.ended && missingOf(inputs).length === 0) {
      await recordFailure(deps.db, missionId, inputs, error).catch(() => undefined);
    }
  }
}
