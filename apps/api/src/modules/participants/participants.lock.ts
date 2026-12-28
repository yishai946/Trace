import { isMissionEnded } from '@trace/domain';
import { and, eq } from 'drizzle-orm';
import type { Tx } from '../../db';
import { missions, participations } from '../../db/schema';
import { missionEnded, notFound, participationEnded } from '../../errors';

/**
 * A searcher's participation, locked for a change of their assignment. The mission is read under a shared lock: polygon
 * deletes and boundary changes lock it for update, so they wait for this change (and it for them); changes of different
 * searchers do not block one another. 409 for an ended mission or participation.
 */
export async function lockAssignmentOf(tx: Tx, missionId: string, participantId: string) {
  const [mission] = await tx
    .select({ status: missions.status })
    .from(missions)
    .where(eq(missions.id, missionId))
    .for('share');
  if (!mission) throw notFound('Mission');
  if (isMissionEnded(mission.status)) throw missionEnded('An ended mission is read-only');

  const [participation] = await tx
    .select({
      id: participations.id,
      searcherId: participations.searcherId,
      callsign: participations.callsign,
      status: participations.status,
      polygonId: participations.polygonId,
      taskStatus: participations.taskStatus,
      positionAt: participations.lastPositionAt,
      batteryMeasuredAt: participations.batteryMeasuredAt,
    })
    .from(participations)
    .where(and(eq(participations.id, participantId), eq(participations.missionId, missionId)))
    .for('update');
  if (!participation) throw notFound('Searcher');
  if (participation.status === 'ended') {
    throw participationEnded("The searcher's activity in this mission has ended");
  }
  return participation;
}
