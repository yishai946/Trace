import { MOVE_CANCELLED_MESSAGE } from '@trace/domain';
import { and, eq, inArray } from 'drizzle-orm';
import type { Tx } from '../../db';
import { messages, moveOrders } from '../../db/schema';
import { loadStoredMessage, storeMessage, type StoredMessage } from '../messages/messages.store';

/**
 * Takes back a searcher's pending move, if there is one, and clears an earlier failed one. The message that asked for
 * it stops waiting for a confirmation. With `notifiedBy` they are also told, by a critical message. Returns what the
 * caller publishes after the commit.
 */
export async function cancelPendingMoves(
  tx: Tx,
  input: { missionId: string; participationId: string; notifiedBy: string | null },
): Promise<StoredMessage[]> {
  const theirs = eq(moveOrders.participationId, input.participationId);
  await tx
    .update(moveOrders)
    .set({ status: 'cancelled' })
    .where(and(theirs, eq(moveOrders.status, 'failed')));
  const cancelled = await tx
    .update(moveOrders)
    .set({ status: 'cancelled', resolvedAt: new Date() })
    .where(and(theirs, eq(moveOrders.status, 'pending')))
    .returning({ messageId: moveOrders.messageId });
  if (cancelled.length === 0) return [];
  const withdrawn = cancelled.map((order) => order.messageId);
  await tx.update(messages).set({ withdrawnAt: new Date() }).where(inArray(messages.id, withdrawn));
  const told = await Promise.all(withdrawn.map((id) => loadStoredMessage(tx, input.missionId, id)));
  if (input.notifiedBy === null) return told;
  return [
    ...told,
    await storeMessage(tx, {
      missionId: input.missionId,
      sentBy: input.notifiedBy,
      urgency: 'critical',
      body: MOVE_CANCELLED_MESSAGE,
      target: { kind: 'searcher', participantId: input.participationId },
      recipientIds: [input.participationId],
    }),
  ];
}
