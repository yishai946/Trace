import type { Participant } from '@trace/schemas';
import { and, eq, isNull } from 'drizzle-orm';
import { assignments, participations, polygons } from '../../db/schema';
import { notFound } from '../../errors';
import { publishPolygons } from '../polygons/polygons.publish';
import { markScanRoutesStale, publishStaleRoutes } from '../scanRoutes/scanRoutes.stale';
import type { ServiceDeps } from '../serviceDeps';
import { assertNoActiveSos } from './participants.activeSos';
import { lockAssignmentOf } from './participants.lock';
import { assertMovable } from './participants.movable';
import { findParticipant } from './participants.read';
import { unassignedPush } from './participants.removalPush';
import { recordParticipantEvent } from './participants.timeline';

/**
 * Takes a searcher off their polygon (decision 136): Available again, waiting for an assignment. The assignment ends and
 * stays in the history (decision 53); routes, reports and Coverage stay. As a move, it is refused for a searcher who is
 * offline in the middle of a search (decision 86); ending their participation (UC-C18) stays possible. A searcher with
 * no polygon changes nothing. 409 SOS_ACTIVE while their SOS is open.
 */
export async function unassignParticipant(
  { db, realtime, push }: ServiceDeps,
  input: { missionId: string; participantId: string; commanderId: string },
): Promise<Participant> {
  const { missionId, participantId } = input;
  const connected = await realtime.connectedSearcherIds(missionId);
  const result = await db.transaction(async (tx) => {
    const participation = await lockAssignmentOf(tx, missionId, participantId);
    const { polygonId } = participation;
    if (participation.status !== 'assigned' || !polygonId) return null;
    await assertMovable(tx, participation, connected);
    // Without a search task the phone stops tracking: an SOS is closed first.
    await assertNoActiveSos(tx, participantId);

    const [polygon] = await tx.select({ name: polygons.name }).from(polygons).where(eq(polygons.id, polygonId));
    if (!polygon) throw new Error('Assigned polygon not found');
    await tx
      .update(assignments)
      .set({ endedAt: new Date() })
      .where(and(eq(assignments.participationId, participantId), isNull(assignments.endedAt)));
    await tx
      .update(participations)
      .set({ status: 'available', polygonId: null, taskStatus: null })
      .where(eq(participations.id, participantId));
    // The other searchers' routes were cut with this searcher in the polygon (#688).
    const staleRoutes = await markScanRoutesStale(tx, [polygonId]);
    const event = await recordParticipantEvent(tx, {
      missionId,
      participationId: participantId,
      actor: { role: 'commander', userId: input.commanderId },
      type: 'participant.unassigned',
      details: { polygonName: polygon.name },
    });
    return { polygonId, staleRoutes, event };
  });

  const participant = await findParticipant({ db, realtime }, missionId, participantId);
  if (!participant) throw notFound('Searcher');
  if (!result) return participant;
  realtime.publish({ type: 'participant.updated', missionId, participant });
  await publishPolygons({ db, realtime }, missionId, [result.polygonId]);
  realtime.publish({ type: 'timeline.recorded', missionId, event: result.event });
  publishStaleRoutes(realtime, { missionId, staleRoutes: result.staleRoutes, causedBy: participant.searcherId });
  void push.notifySearchers({ missionId, searcherIds: [participant.searcherId], message: unassignedPush() });
  return participant;
}
