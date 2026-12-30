import type { TimelineEvent } from '@trace/schemas';
import { URGENCY_LABEL } from '../messageView';
import type { EventView, Segment } from '.';

type ActivityEvent = Extract<
  TimelineEvent,
  {
    type:
      | 'search.finished'
      | 'polygon.renamed'
      | 'participant.assigned'
      | 'participant.joined'
      | 'participant.ended'
      | 'participant.unassigned'
      | 'message.sent';
  }
>;

export const isActivityEvent = (event: TimelineEvent): event is ActivityEvent =>
  [
    'search.finished',
    'polygon.renamed',
    'participant.assigned',
    'participant.joined',
    'participant.ended',
    'participant.unassigned',
    'message.sent',
  ].includes(event.type);

/** "[07] שם" for the searcher the event is about, from its subject. */
function who({ subject }: TimelineEvent): Segment[] {
  return subject.callsign === null
    ? [subject.label ?? '']
    : [{ callsign: subject.callsign }, ` ${subject.label ?? ''}`];
}

const view = (badge: string, segments: Segment[], warning = false): EventView => ({
  badge,
  danger: false,
  warning,
  segments,
  destination: null,
});

function recipientsText(count: number): string {
  return count === 1 ? 'למחפש אחד' : `ל-${count} מחפשים`;
}

function participantView(event: Extract<ActivityEvent, { type: `participant.${string}` }>): EventView {
  switch (event.type) {
    case 'participant.assigned': {
      const { polygonName, previousPolygonName } = event.details;
      const move =
        previousPolygonName === null ? `שובץ ל${polygonName}` : `הועבר מ${previousPolygonName} ל${polygonName}`;
      return view('שיבוץ', [...who(event), ` ${move}`]);
    }
    case 'participant.unassigned':
      return view('שיבוץ', [...who(event), ` הוסר מ${event.details.polygonName}`]);
    case 'participant.joined':
      return view('מחפש', [...who(event), event.details.rejoined ? ' חזר למסע' : ' הצטרף למסע']);
    case 'participant.ended':
      return view('מחפש', [
        ...who(event),
        event.actor.kind === 'commander' ? ': סיום פעילות על ידי המנהל' : ': סיום פעילות ביוזמת המחפש',
      ]);
  }
}

/** The events about who does what: finishing a search, renaming a polygon, assigning, joining, leaving, messages. */
export function describeActivity(event: ActivityEvent): EventView {
  switch (event.type) {
    case 'search.finished': {
      const by = event.actor.kind === 'searcher' ? [{ callsign: event.actor.callsign }, ` ${event.actor.name} `] : [];
      return view('חיפוש', [...by, `סיים חיפוש ב${event.subject.label ?? ''}`]);
    }
    case 'polygon.renamed':
      return view('פוליגון', [`שם הפוליגון "${event.details.previousName}" שונה ל"${event.subject.label ?? ''}"`]);
    case 'message.sent': {
      const { urgency, recipients } = event.details;
      return view(
        'הודעה',
        [`נשלחה הודעה ${URGENCY_LABEL[urgency]} ${recipientsText(recipients)}`],
        urgency === 'critical',
      );
    }
    default:
      return participantView(event);
  }
}
