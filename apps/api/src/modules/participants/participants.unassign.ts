import type { Participant, TimelineEvent } from '@trace/schemas';
import { and, eq, isNull } from 'drizzle-orm';
import type { Tx } from '../../db';
import { assignments, participations, polygons } from '../../db/schema';
import { notFound } from '../../errors';
import { publishMessage, type StoredMessage } from '../messages/messages.store';
import { cancelPendingMoves } from '../moves/moves.cancel';
import { publishPolygons } from '../polygons/polygons.publish';
import { markScanRoutesStale, publishStaleRoutes, type StaleRoute } from '../scanRoutes/scanRoutes.stale';
import type { ServiceDeps } from '../serviceDeps';
import { assertNoActiveSos } from './participants.activeSos';
import { lockAssignmentOf } from './participants.lock';
import { assertMovable } from './participants.movable';
import { findParticipant } from './participants.read';
import { unassignedPush } from './participants.removalPush';
import { recordParticipantEvent } from './participants.timeline';

/** What taking one searcher off their polygon did, to announce after the commit. */
export interface UnassignmentChange {
  participantId: string;
  polygonId: string;
  event: TimelineEvent;
  staleRoutes: StaleRoute[];
  cancellations: StoredMessage[];
}

interface UnassignmentInput {
  missionId: string;
  participantId: string;
  commanderId: string;
}

/**
 * Takes a searcher off their polygon inside the caller's transaction (decision 136). Null when they have none.
 * `connected` is null when the searcher asked for it themselves, by confirming to return (see `applyAssignment`).
 */
export async function applyUnassignment(
  tx: Tx,
  { missionId, participantId, commanderId }: UnassignmentInput,
  connected: ReadonlySet<string> | null,
): Promise<UnassignmentChange | null> {
  const participation = await lockAssignmentOf(tx, missionId, participantId);
  const { polygonId } = participation;
  if (participation.status !== 'assigned' || !polygonId) return null;
  if (connected) await assertMovable(tx, participation, connected);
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
    actor: { role: 'commander', userId: commanderId },
    type: 'participant.unassigned',
    details: { polygonName: polygon.name },
  });
  const cancellations = await cancelPendingMoves(tx, {
    missionId,
    participationId: participantId,
    notifiedBy: commanderId,
  });
  return { participantId, polygonId, event, staleRoutes, cancellations };
}

/** Tells the mission about a committed removal from a polygon, and returns the searcher as they are now. */
export async function publishUnassignment(
  { db, realtime, push }: ServiceDeps,
  missionId: string,
  change: UnassignmentChange,
) {
  const participant = await findParticipant({ db, realtime }, missionId, change.participantId);
  if (!participant) return undefined;
  realtime.publish({ type: 'participant.updated', missionId, participant });
  await publishPolygons({ db, realtime }, missionId, [change.polygonId]);
  realtime.publish({ type: 'timeline.recorded', missionId, event: change.event });
  publishStaleRoutes(realtime, { missionId, staleRoutes: change.staleRoutes, causedBy: participant.searcherId });
  for (const cancellation of change.cancellations) publishMessage({ realtime, push }, missionId, cancellation);
  return participant;
}

/**
 * Takes a searcher off their polygon (decision 136): Available again, waiting for an assignment. The assignment ends and
 * stays in the history (decision 53); routes, reports and Coverage stay. As a move, it is refused for a searcher who is
 * offline in the middle of a search (decision 86); ending their participation (UC-C18) stays possible. A searcher with
 * no polygon changes nothing. 409 SOS_ACTIVE while their SOS is open.
 */
export async function unassignParticipant(deps: ServiceDeps, input: UnassignmentInput): Promise<Participant> {
  const { missionId, participantId } = input;
  const connected = await deps.realtime.connectedSearcherIds(missionId);
  const change = await deps.db.transaction((tx) => applyUnassignment(tx, input, connected));
  if (!change) {
    const unchanged = await findParticipant(deps, missionId, participantId);
    if (!unchanged) throw notFound('Searcher');
    return unchanged;
  }
  const participant = await publishUnassignment(deps, missionId, change);
  if (!participant) throw notFound('Searcher');
  void deps.push.notifySearchers({ missionId, searcherIds: [participant.searcherId], message: unassignedPush() });
  return participant;
}
