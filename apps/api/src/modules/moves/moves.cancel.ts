import { MOVE_CANCELLED_MESSAGE } from '@trace/domain';
import { and, eq } from 'drizzle-orm';
import type { Tx } from '../../db';
import { moveOrders } from '../../db/schema';
import { storeMessage, type StoredMessage } from '../messages/messages.store';

/**
 * Takes back a searcher's pending move, if there is one. With `notifiedBy` they are told so, by a critical message
 * that stands after the one that asked them to move; the caller publishes it after the commit.
 */
export async function cancelPendingMoves(
  tx: Tx,
  input: { missionId: string; participationId: string; notifiedBy: string | null },
): Promise<StoredMessage[]> {
  const cancelled = await tx
    .update(moveOrders)
    .set({ status: 'cancelled', resolvedAt: new Date() })
    .where(and(eq(moveOrders.participationId, input.participationId), eq(moveOrders.status, 'pending')))
    .returning({ id: moveOrders.id });
  if (cancelled.length === 0 || input.notifiedBy === null) return [];
  return [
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
