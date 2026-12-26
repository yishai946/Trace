import type { TimelineEvent } from '@trace/schemas';

/** Whether an event is a change worth showing in "שינויים אחרונים" (Cd05): a details change, a pause or resume, or an LKP that moved. */
function isRecentChange(event: TimelineEvent): boolean {
  if (event.type === 'lkp.changed') return event.details.previousObservedAt !== null;
  return (
    event.type === 'mission.details_changed' ||
    event.type === 'mission.profile_changed' ||
    event.type === 'mission.paused' ||
    event.type === 'mission.resumed'
  );
}

/**
 * The recent changes, newest first, from the Timeline as the API orders it (oldest first). The first LKP is the
 * mission's creation, not a change.
 */
export function recentChanges(events: TimelineEvent[]): TimelineEvent[] {
  return events.filter(isRecentChange).reverse();
}
