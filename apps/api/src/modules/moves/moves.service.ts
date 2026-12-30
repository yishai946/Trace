import type { MoveOrder, MoveResult } from '@trace/schemas';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { messageRecipients, moveOrders } from '../../db/schema';
import { canSendMessage } from '@trace/domain';
import { missionEnded, notFound } from '../../errors';
import { isoOrNull } from '../isoOrNull';
import { lockMission } from '../lockMission';
import { publishMessage } from '../messages/messages.store';
import { publishAssignment } from '../participants/participants.applyAssignment';
import type { ServiceDeps } from '../serviceDeps';
import { cancelPendingMoves } from './moves.cancel';
import { createMoveOrders, type MovesInput } from './moves.request';

/** Carries out the commander's list of moves, all or none, and tells the mission (decision 140). */
export async function requestMoves(deps: ServiceDeps, input: MovesInput): Promise<{ results: MoveResult[] }> {
  const { missionId } = input;
  const connected = await deps.realtime.connectedSearcherIds(missionId);
  const requested = await deps.db.transaction((tx) => createMoveOrders(tx, input, connected));
  for (const change of requested.assignments) await publishAssignment(deps, missionId, change);
  for (const message of requested.messages) publishMessage(deps, missionId, message);
  for (const event of requested.events) deps.realtime.publish({ type: 'timeline.recorded', missionId, event });
  return { results: requested.results };
}

/** The moves the commander still follows: the pending ones and the ones that failed. Oldest first. */
export async function listMoves({ db }: ServiceDeps, missionId: string): Promise<{ moves: MoveOrder[] }> {
  const rows = await db
    .select({
      id: moveOrders.id,
      participantId: moveOrders.participationId,
      fromPolygonId: moveOrders.fromPolygonId,
      toPolygonId: moveOrders.toPolygonId,
      status: moveOrders.status,
      failure: moveOrders.failure,
      createdAt: moveOrders.createdAt,
      deliveredAt: messageRecipients.deliveredAt,
      readAt: messageRecipients.readAt,
    })
    .from(moveOrders)
    .innerJoin(
      messageRecipients,
      and(
        eq(messageRecipients.messageId, moveOrders.messageId),
        eq(messageRecipients.participationId, moveOrders.participationId),
      ),
    )
    .where(and(eq(moveOrders.missionId, missionId), inArray(moveOrders.status, ['pending', 'failed'])))
    .orderBy(asc(moveOrders.createdAt));
  return {
    moves: rows.map((row) => ({
      ...row,
      createdAt: row.createdAt.toISOString(),
      deliveredAt: isoOrNull(row.deliveredAt),
      readAt: isoOrNull(row.readAt),
    })),
  };
}

/**
 * Takes back a pending move and tells the searcher, or clears a failed one from the commander's list. A move already
 * applied or cancelled is left as it is.
 */
export async function cancelMove(
  deps: ServiceDeps,
  input: { missionId: string; moveId: string; commanderId: string },
): Promise<void> {
  const { missionId, moveId, commanderId } = input;
  const messages = await deps.db.transaction(async (tx) => {
    await lockMission(tx, missionId, {
      allowed: canSendMessage,
      refusal: () => missionEnded('An ended mission is read-only'),
    });
    const [order] = await tx
      .select({ participationId: moveOrders.participationId, status: moveOrders.status })
      .from(moveOrders)
      .where(and(eq(moveOrders.id, moveId), eq(moveOrders.missionId, missionId)));
    if (!order) throw notFound('Move');
    if (order.status === 'failed') {
      await tx.update(moveOrders).set({ status: 'cancelled' }).where(eq(moveOrders.id, moveId));
    }
    if (order.status !== 'pending') return [];
    return cancelPendingMoves(tx, { missionId, participationId: order.participationId, notifiedBy: commanderId });
  });
  for (const message of messages) publishMessage(deps, missionId, message);
}
