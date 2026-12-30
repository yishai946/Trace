import { MOVE_FAILED_MESSAGE } from '@trace/domain';
import type { ErrorCode } from '@trace/schemas';
import { and, eq, type SQL } from 'drizzle-orm';
import { moveOrders, polygons } from '../../db/schema';
import { AppError } from '../../errors';
import { publishMessage, storeMessage } from '../messages/messages.store';
import {
  applyAssignment,
  publishAssignment,
  type AssignmentChange,
} from '../participants/participants.applyAssignment';
import { lockAssignmentOf } from '../participants/participants.lock';
import { applyUnassignment, publishUnassignment, type UnassignmentChange } from '../participants/participants.unassign';
import type { ServiceDeps } from '../serviceDeps';

type Change = { removed: UnassignmentChange; moved: null } | { moved: AssignmentChange; removed: null };

/**
 * Applies the move that a confirmed message carried, if it is still pending (decision 140). The searcher confirmed, so
 * they are within reach. A move that can no longer be done (the polygon is gone, their SOS is active, the mission
 * ended) is kept as failed with the reason, for the commander.
 */
export async function applyConfirmedMove(
  deps: ServiceDeps,
  input: { missionId: string; messageId: string; participantId: string },
): Promise<void> {
  const { missionId, messageId, participantId } = input;
  const pending = and(
    eq(moveOrders.messageId, messageId),
    eq(moveOrders.participationId, participantId),
    eq(moveOrders.status, 'pending'),
  );
  const [found] = await deps.db.select({ id: moveOrders.id }).from(moveOrders).where(pending);
  if (!found) return;
  try {
    const change = await deps.db.transaction(async (tx): Promise<Change | null> => {
      // The searcher first, as in every change of an assignment; the order is read again under that lock.
      await lockAssignmentOf(tx, missionId, participantId);
      const [order] = await tx
        .update(moveOrders)
        .set({ status: 'applied', resolvedAt: new Date() })
        .where(pending)
        .returning({ toPolygonId: moveOrders.toPolygonId, commanderId: moveOrders.createdBy });
      if (!order) return null;
      const who = { missionId, participantId, commanderId: order.commanderId };
      if (order.toPolygonId === null) {
        const removed = await applyUnassignment(tx, who, null);
        return removed && { removed, moved: null };
      }
      const [target] = await tx
        .select({ status: polygons.status })
        .from(polygons)
        .where(eq(polygons.id, order.toPolygonId));
      if (target?.status === 'completed') throw new AppError(409, 'INVALID_STATUS_CHANGE', 'The polygon is Completed');
      const moved = await applyAssignment(tx, { ...who, polygonId: order.toPolygonId }, null);
      return moved && { moved, removed: null };
    });
    if (!change) return;
    // No push for a return to the rally point: the searcher has just confirmed it on their phone.
    if (change.removed) await publishUnassignment(deps, missionId, change.removed);
    else await publishAssignment(deps, missionId, change.moved);
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
    await fail(deps, { missionId, participantId, pending, code: error.code });
  }
}

/** Keeps the move as failed, and tells the searcher, who was just asked to confirm it, to stay where they are. */
async function fail(
  deps: ServiceDeps,
  {
    missionId,
    participantId,
    pending,
    code,
  }: { missionId: string; participantId: string; pending: SQL | undefined; code: ErrorCode },
): Promise<void> {
  const message = await deps.db.transaction(async (tx) => {
    const [order] = await tx
      .update(moveOrders)
      .set({ status: 'failed', failure: code, resolvedAt: new Date() })
      .where(pending)
      .returning({ commanderId: moveOrders.createdBy });
    if (!order || code === 'MISSION_ENDED' || code === 'PARTICIPATION_ENDED') return null;
    return storeMessage(tx, {
      missionId,
      sentBy: order.commanderId,
      urgency: 'important',
      body: MOVE_FAILED_MESSAGE,
      target: { kind: 'searcher', participantId },
      recipientIds: [participantId],
    });
  });
  if (message) publishMessage(deps, missionId, message);
}
