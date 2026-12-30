import { and, eq, isNull } from 'drizzle-orm';
import type { TimelineEvent } from '@trace/schemas';
import type { Tx } from '../../db';
import { assignments, participations, polygons } from '../../db/schema';
import { AppError } from '../../errors';
import { publishMessage, type StoredMessage } from '../messages/messages.store';
import { cancelPendingMoves } from '../moves/moves.cancel';
import { publishPolygons } from '../polygons/polygons.publish';
import { markScanRoutesStale, publishStaleRoutes, type StaleRoute } from '../scanRoutes/scanRoutes.stale';
import type { ServiceDeps } from '../serviceDeps';
import { recordEvent, type EventActor } from '../timeline/timeline.service';
import { assertNoActiveSos } from './participants.activeSos';
import { lockAssignmentOf } from './participants.lock';
import { assertMovable } from './participants.movable';
import { findParticipant } from './participants.read';
import { recordParticipantEvent } from './participants.timeline';

/** What a change of one searcher's assignment did, to announce after the commit. */
export interface AssignmentChange {
  participantId: string;
  /** The polygons whose searcher count changed. */
  polygonIds: string[];
  events: TimelineEvent[];
  staleRoutes: StaleRoute[];
  /** Told to a searcher whose pending move this change replaced. */
  cancellations: StoredMessage[];
}

export interface AssignmentInput {
  missionId: string;
  participantId: string;
  polygonId: string;
  commanderId: string;
}

/**
 * Puts a searcher on a polygon inside the caller's transaction (UC-C09): the previous assignment ends and stays in the
 * history, the new task is Ready and an unassigned or Completed polygon becomes Active. Null when they are already
 * there. `connected` are the searchers with an open connection, so that an offline one is not moved (decision 86); it
 * is null when the searcher asked for it themselves, by confirming a move.
 */
export async function applyAssignment(
  tx: Tx,
  input: AssignmentInput,
  connected: ReadonlySet<string> | null,
): Promise<AssignmentChange | null> {
  const participation = await lockAssignmentOf(tx, input.missionId, input.participantId);

  const [polygon] = await tx
    .select({ id: polygons.id, name: polygons.name, status: polygons.status })
    .from(polygons)
    .where(and(eq(polygons.id, input.polygonId), eq(polygons.missionId, input.missionId), isNull(polygons.deletedAt)));
  if (!polygon) throw new AppError(404, 'POLYGON_NOT_FOUND', 'The polygon is not on the mission map');
  if (participation.status === 'assigned' && participation.polygonId === polygon.id) return null;
  await assertNoActiveSos(tx, participation.id);
  if (participation.status === 'assigned' && connected) await assertMovable(tx, participation, connected);

  const previous = participation.polygonId
    ? (await tx.select({ name: polygons.name }).from(polygons).where(eq(polygons.id, participation.polygonId)))[0]
    : undefined;
  const now = new Date();
  await tx
    .update(assignments)
    .set({ endedAt: now })
    .where(and(eq(assignments.participationId, participation.id), isNull(assignments.endedAt)));
  await tx.insert(assignments).values({
    participationId: participation.id,
    polygonId: polygon.id,
    assignedBy: input.commanderId,
    assignedAt: now,
  });
  await tx
    .update(participations)
    .set({ status: 'assigned', polygonId: polygon.id, taskStatus: 'ready' })
    .where(eq(participations.id, participation.id));
  // The scan routes of both polygons were cut for the searchers they had (#605).
  const staleRoutes = await markScanRoutesStale(tx, [participation.polygonId, polygon.id]);
  const actor: EventActor = { role: 'commander', userId: input.commanderId };
  const assigned = await recordParticipantEvent(tx, {
    missionId: input.missionId,
    participationId: participation.id,
    actor,
    type: 'participant.assigned',
    details: { polygonId: polygon.id, polygonName: polygon.name, previousPolygonName: previous?.name ?? null },
  });
  const change: AssignmentChange = {
    participantId: participation.id,
    polygonIds: [participation.polygonId, polygon.id].filter((id) => id !== null),
    events: [assigned],
    staleRoutes,
    cancellations: await cancelPendingMoves(tx, {
      missionId: input.missionId,
      participationId: participation.id,
      notifiedBy: input.commanderId,
    }),
  };
  const reactivated = await activate(tx, { missionId: input.missionId, actor, polygon });
  if (reactivated) change.events.push(reactivated);
  return change;
}

/**
 * Assigning makes a polygon Active. Assigning to a Completed one brings it back (decision 57), and that is recorded:
 * concurrent assignments both read Completed, so only the update that changes it records the return.
 */
async function activate(
  tx: Tx,
  {
    missionId,
    actor,
    polygon,
  }: { missionId: string; actor: EventActor; polygon: { id: string; name: string; status: string } },
): Promise<TimelineEvent | null> {
  if (polygon.status === 'active') return null;
  const [reactivated] = await tx
    .update(polygons)
    .set({ status: 'active' })
    .where(and(eq(polygons.id, polygon.id), eq(polygons.status, 'completed')))
    .returning({ id: polygons.id });
  if (!reactivated) {
    await tx.update(polygons).set({ status: 'active' }).where(eq(polygons.id, polygon.id));
    return null;
  }
  return recordEvent(tx, {
    missionId,
    actor,
    type: 'polygon.reactivated',
    subject: { kind: 'polygon', id: polygon.id, label: polygon.name },
    details: {},
  });
}

/** Tells the mission about a committed assignment change, and returns the searcher as they are now. */
export async function publishAssignment(
  { db, realtime, push }: ServiceDeps,
  missionId: string,
  change: AssignmentChange,
) {
  const participant = await findParticipant({ db, realtime }, missionId, change.participantId);
  if (!participant) return undefined;
  realtime.publish({ type: 'participant.updated', missionId, participant });
  await publishPolygons({ db, realtime }, missionId, change.polygonIds);
  for (const event of change.events) realtime.publish({ type: 'timeline.recorded', missionId, event });
  // The other searchers of both polygons: their routes were cut for the searchers the polygon had (#688).
  publishStaleRoutes(realtime, { missionId, staleRoutes: change.staleRoutes, causedBy: participant.searcherId });
  for (const cancellation of change.cancellations) publishMessage({ realtime, push }, missionId, cancellation);
  return participant;
}
