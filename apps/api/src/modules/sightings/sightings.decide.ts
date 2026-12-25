import { isLkpCandidate } from '@trace/domain';
import { PointGeometry, type LkpDecision, type LkpDecisionResult, type TimelineEvent } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { lkpPoints, sightings } from '../../db/schema';
import { AppError } from '../../errors';
import { requestProbability } from '../probability';
import type { ServiceDeps } from '../serviceDeps';
import { requestTerrainForMission } from '../terrain/terrain.mission';
import { recordEvent } from '../timeline/timeline.service';
import { currentLkp, findSighting, lockLkp, lockedAt, toLkp, toSighting } from './sightings.service';

/**
 * The commander's answer to the LKP suggestion. Accepting adds a new LKP point and keeps the old ones as history;
 * rejecting changes nothing but the sighting. Only an undecided sighting later than the current LKP can be decided.
 */
export async function decideLkp(
  deps: ServiceDeps,
  input: { missionId: string; sightingId: string; decision: LkpDecision; userId: string },
): Promise<LkpDecisionResult> {
  const { db, realtime } = deps;
  const result = await db.transaction(async (tx) => {
    await lockLkp(tx, input.missionId);
    const found = await findSighting(tx, input.missionId, input.sightingId);
    const current = await currentLkp(tx, input.missionId);
    if (!isLkpCandidate(found, current?.observedAt ?? null)) {
      throw new AppError(
        409,
        'SIGHTING_NOT_LKP_CANDIDATE',
        'The sighting was already decided or is not later than the current LKP',
        { lkpDecision: found.lkpDecision },
      );
    }
    await tx
      .update(sightings)
      // The sighting that becomes the LKP is no clue any more: the new LKP carries the whole map.
      .set({
        lkpDecision: input.decision,
        decidedAt: new Date(),
        ...(input.decision === 'accepted' ? { heatmapIncluded: false } : {}),
      })
      .where(eq(sightings.id, found.id));
    let lkpPointId: string | null = null;
    if (input.decision === 'accepted') {
      const [point] = await tx
        .insert(lkpPoints)
        .values({
          missionId: input.missionId,
          position: PointGeometry.parse(JSON.parse(found.position)),
          observedAt: found.observedAt,
          sightingId: found.id,
          setBy: input.userId,
          createdAt: lockedAt,
        })
        .returning({ id: lkpPoints.id });
      lkpPointId = point?.id ?? null;
    }
    const lkp = await currentLkp(tx, input.missionId);
    if (!lkp) throw new Error('The mission has no LKP');
    const updated = await findSighting(tx, input.missionId, found.id);
    const event: TimelineEvent | null =
      input.decision === 'accepted' && lkpPointId
        ? await recordEvent(tx, {
            missionId: input.missionId,
            actor: { role: 'commander', userId: input.userId },
            type: 'lkp.changed',
            subject: { kind: 'lkp', id: lkpPointId, label: null },
            details: {
              observedAt: found.observedAt.toISOString(),
              previousObservedAt: current?.observedAt.toISOString() ?? null,
            },
          })
        : null;
    return { sighting: toSighting(updated, lkp), lkp: toLkp(lkp), event };
  });
  realtime.publish({ type: 'sighting.saved', missionId: input.missionId, sighting: result.sighting });
  if (input.decision === 'accepted') {
    realtime.publish({ type: 'lkp.changed', missionId: input.missionId, lkp: result.lkp });
    // A new LKP moves the heat map: the terrain around it is loaded if it is not there yet (#855).
    await requestTerrainForMission(deps, input.missionId);
    await requestProbability(deps, input.missionId);
  }
  if (result.event) realtime.publish({ type: 'timeline.recorded', missionId: input.missionId, event: result.event });
  return { sighting: result.sighting, lkp: result.lkp };
}
