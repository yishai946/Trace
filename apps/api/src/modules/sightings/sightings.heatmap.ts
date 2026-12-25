import type { Sighting, TimelineEvent } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { sightings } from '../../db/schema';
import { AppError } from '../../errors';
import { requestProbability } from '../probability';
import type { ServiceDeps } from '../serviceDeps';
import { recordEvent } from '../timeline/timeline.service';
import { currentLkp, findSighting, lockLkp, toSighting } from './sightings.service';

/**
 * The commander includes a sighting in the heat map as a clue, or takes it out (UC-C29, decision 114). The strength is
 * the system's, by the kind of report; the map is calculated again as a new version. The sighting that became the LKP is
 * not a clue (409 SIGHTING_IS_LKP), and an ended mission cannot change (409 MISSION_ENDED, from the lock). Asking for the
 * state it already has changes nothing and calculates nothing. A change is recorded on the Timeline as
 * `sighting.heatmap_changed`.
 */
export async function setHeatmapInclusion(
  deps: ServiceDeps,
  input: { missionId: string; sightingId: string; userId: string; included: boolean },
): Promise<Sighting> {
  const { db, realtime } = deps;
  const { sighting, changed, event } = await db.transaction(async (tx) => {
    await lockLkp(tx, input.missionId);
    const found = await findSighting(tx, input.missionId, input.sightingId);
    if (found.lkpDecision === 'accepted') {
      throw new AppError(409, 'SIGHTING_IS_LKP', 'The sighting became the LKP, so it is not a clue');
    }
    if (found.heatmapIncluded !== input.included) {
      await tx.update(sightings).set({ heatmapIncluded: input.included }).where(eq(sightings.id, found.id));
    }
    const updated = await findSighting(tx, input.missionId, found.id);
    const changed = found.heatmapIncluded !== input.included;
    const event: TimelineEvent | null = changed
      ? await recordEvent(tx, {
          missionId: input.missionId,
          actor: { role: 'commander', userId: input.userId },
          type: 'sighting.heatmap_changed',
          subject: { kind: 'sighting', id: found.id, label: null },
          details: { included: input.included, source: found.source },
        })
      : null;
    return { sighting: toSighting(updated, await currentLkp(tx, input.missionId)), changed, event };
  });
  if (changed) {
    realtime.publish({ type: 'sighting.saved', missionId: input.missionId, sighting });
    if (event) realtime.publish({ type: 'timeline.recorded', missionId: input.missionId, event });
    await requestProbability(deps, input.missionId);
  }
  return sighting;
}
