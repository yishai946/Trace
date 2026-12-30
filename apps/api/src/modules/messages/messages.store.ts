import type { MessageUrgency } from '@trace/domain';
import type { Message, OwnMessage, SendMessageBody } from '@trace/schemas';
import { sql } from 'drizzle-orm';
import type { z } from 'zod';
import type { Tx } from '../../db';
import { messageRecipients, messages } from '../../db/schema';
import type { ServiceDeps } from '../serviceDeps';
import { loadMessages, toOwnMessage } from './messages.read';

/** The push notification title per urgency. Sound and importance per urgency need real push, which is not set up (docs/TECH_STACK.md). */
const PUSH_TITLES: Record<MessageUrgency, string> = {
  normal: 'הודעה מהמנהל',
  important: 'הודעה חשובה מהמנהל',
  critical: 'הודעה קריטית מהמנהל',
};

/** The message and, per recipient, what that searcher's app receives. */
export interface StoredMessage {
  message: Message;
  deliveries: { searcherId: string; message: OwnMessage }[];
}

/**
 * Stores a message and its fixed recipients (decision 77), inside the caller's transaction. The caller decides who
 * may send and to whom; it publishes the events and the push after the commit.
 */
export async function storeMessage(
  tx: Tx,
  input: {
    missionId: string;
    sentBy: string;
    urgency: MessageUrgency;
    body: string;
    target: z.output<typeof SendMessageBody>['target'];
    recipientIds: string[];
  },
): Promise<StoredMessage> {
  const { missionId, target } = input;
  const [inserted] = await tx
    .insert(messages)
    .values({
      missionId,
      sentBy: input.sentBy,
      urgency: input.urgency,
      body: input.body,
      targetKind: target.kind,
      targetPolygonIds: target.kind === 'polygons' ? target.polygonIds : null,
      targetParticipantId: target.kind === 'searcher' ? target.participantId : null,
      // Read inside the lock, so the order follows the commits (as sightings).
      createdAt: sql`clock_timestamp()`,
    })
    .returning({ id: messages.id });
  if (!inserted) throw new Error('Message insert returned no row');
  await tx
    .insert(messageRecipients)
    .values(input.recipientIds.map((participationId) => ({ messageId: inserted.id, participationId })));

  return loadStoredMessage(tx, missionId, inserted.id);
}

/** A stored message with what each recipient's app receives. */
export async function loadStoredMessage(tx: Tx, missionId: string, messageId: string): Promise<StoredMessage> {
  const [message] = await loadMessages(tx, missionId, [messageId]);
  if (!message) throw new Error('Saved message not found');
  const deliveries = message.recipients.map((recipient) => ({
    searcherId: recipient.searcherId,
    message: toOwnMessage(message, recipient),
  }));
  return { message, deliveries };
}

/** Tells the mission and the recipients about a stored message; the push is best effort and never fails the send. */
export function publishMessage(
  { realtime, push }: Pick<ServiceDeps, 'realtime' | 'push'>,
  missionId: string,
  { message, deliveries }: StoredMessage,
): void {
  realtime.publish({ type: 'message.sent', missionId, message });
  for (const delivery of deliveries) {
    realtime.publish({
      type: 'message.received',
      missionId,
      searcherId: delivery.searcherId,
      message: delivery.message,
    });
  }
  // A withdrawn message is told again only to take it off the screen.
  if (message.withdrawn) return;
  // Best effort: push never fails or delays the send.
  void push.notifySearchers({
    missionId,
    searcherIds: deliveries.map((delivery) => delivery.searcherId),
    message: {
      title: PUSH_TITLES[message.urgency],
      body: message.body,
      data: { missionId, screen: 'messages' },
    },
  });
}
