import { and, eq } from 'drizzle-orm';
import { moveOrders } from '../../db/schema';
import { AppError } from '../../errors';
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
      const moved = await applyAssignment(tx, { ...who, polygonId: order.toPolygonId }, null);
      return moved && { moved, removed: null };
    });
    if (!change) return;
    // No push for a return to the rally point: the searcher has just confirmed it on their phone.
    if (change.removed) await publishUnassignment(deps, missionId, change.removed);
    else await publishAssignment(deps, missionId, change.moved);
  } catch (error) {
    if (!(error instanceof AppError)) throw error;
    await deps.db
      .update(moveOrders)
      .set({ status: 'failed', failure: error.code, resolvedAt: new Date() })
      .where(pending);
  }
}
