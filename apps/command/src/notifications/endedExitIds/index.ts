import type { TimelineEvent } from '@trace/schemas';

type Exit = Extract<TimelineEvent, { type: 'searcher.left_polygon' }>;

/** Whether `event`, recorded after the exit, shows that its searcher came back or stopped Searching there. */
function ends(event: TimelineEvent, exit: Exit): boolean {
  const searcher = exit.subject.id;
  switch (event.type) {
    case 'searcher.returned_to_polygon':
    case 'participant.assigned':
    case 'participant.joined':
    case 'participant.ended':
    case 'participant.unassigned':
      return event.subject.id === searcher;
    case 'search.finished':
      return event.actor.kind === 'searcher' && event.actor.participantId === searcher;
    case 'polygon.completed':
    case 'polygon.deleted':
      return event.subject.id === exit.details.polygonId;
    case 'mission.paused':
    case 'mission.ended':
      return true;
    default:
      return false;
  }
}

/**
 * The notification ids of the exits that are over, from the Timeline (oldest event first). Only an event that says so
 * counts: a searcher list that is behind must never hide a searcher who is outside now.
 */
export function endedExitIds(events: TimelineEvent[]): string[] {
  return events.flatMap((event, index) =>
    event.type === 'searcher.left_polygon' && events.slice(index + 1).some((later) => ends(later, event))
      ? [`warning:${event.id}`]
      : [],
  );
}
