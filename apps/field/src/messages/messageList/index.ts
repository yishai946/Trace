import type { OwnMessage } from '@trace/schemas';

/** Puts a message in the list (replacing the one with its id), newest first, as the server lists them. */
export function upsertMessage(list: OwnMessage[], message: OwnMessage): OwnMessage[] {
  return [...list.filter((item) => item.id !== message.id), message].sort((a, b) => b.sentAt.localeCompare(a.sentAt));
}

/** Critical and not yet acknowledged. */
export function awaitsAcknowledgement(message: OwnMessage): boolean {
  return message.requiresAcknowledgement && message.status !== 'acknowledged';
}

/** The order on the screen: what waits for a confirmation first, the rest after it, each side as listed (newest first). */
export function urgentFirst(list: OwnMessage[]): OwnMessage[] {
  return [...list.filter(awaitsAcknowledgement), ...list.filter((message) => !awaitsAcknowledgement(message))];
}

/**
 * Unread, or critical and not yet acknowledged: the commander is still waiting for the searcher (decision 27). One in
 * `confirmed` (by id) was confirmed on this phone and only waits to be sent, so nothing is left for the searcher to do.
 */
export function needsAttention(message: OwnMessage, confirmed: Record<string, unknown> = {}): boolean {
  if (message.requiresAcknowledgement && confirmed[message.id]) return false;
  return message.status === 'sent' || awaitsAcknowledgement(message);
}

export function countNeedingAttention(list: OwnMessage[], confirmed: Record<string, unknown> = {}): number {
  return list.filter((message) => needsAttention(message, confirmed)).length;
}
