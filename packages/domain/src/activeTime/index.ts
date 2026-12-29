/** A moment the searcher's activity started again or ended, as the mission's Timeline records it. */
export interface ActivityEvent {
  type: 'participant.joined' | 'participant.ended';
  occurredAt: Date;
}

/**
 * How long a searcher took part in a mission, in whole seconds: from joining until the activity ended, added up over
 * every time they joined again, without the time in between. `events` are oldest first.
 */
export function activeSeconds(joinedAt: Date, events: readonly ActivityEvent[]): number {
  let since: Date | null = joinedAt;
  let total = 0;
  for (const event of events) {
    if (event.type === 'participant.joined') since ??= event.occurredAt;
    else if (since) {
      total += Math.max(0, event.occurredAt.getTime() - since.getTime());
      since = null;
    }
  }
  return Math.floor(total / 1000);
}
