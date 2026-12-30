import { detailChangesText, profileChangesText, profileSuggestedText, STOP_REASON_LABELS } from '@trace/domain';
import type { TimelineEvent } from '@trace/schemas';
import { timeLabelWithDate } from '../timeLabel';
import { describeActivity, isActivityEvent } from './activity';
import { DESTINATION_OF, type EventDestination } from './destinations';
import { describePresence } from './presence';
import { foundOnMapText, versionText } from './probability';
import { heatmapSegments, sightingSegments } from './sighting';
import { formatEventTime } from './time';

export { CATEGORY_OF, TIMELINE_CATEGORIES, type TimelineCategory } from './categories';
export { recentChanges } from './recentChanges';
export { DESTINATION_LABEL, type EventDestination } from './destinations';
export { formatEventTime, spansDays, spansDaysOf } from './time';

/** A piece of an event's text: plain text, or a searcher's callsign shown as a chip. */
export type Segment = string | { callsign: number };

export interface EventView {
  badge: string;
  /** SOS: solid danger badge and a tinted row. */
  danger: boolean;
  /** A warning (UC-S04): an outlined warning badge (no row tint: there is no warning tint token), a step below the SOS. */
  warning: boolean;
  segments: Segment[];
  /** Where "מעבר אל" leads; null when the event has no screen of its own. */
  destination: EventDestination | null;
}

const plain = (badge: string, text: string): EventView => ({
  badge,
  danger: false,
  warning: false,
  segments: [text],
  destination: null,
});

function boundaryText(label: string, outside: number): string {
  if (outside === 0) return `הגבול של ${label} שונה`;
  if (outside === 1) return `הגבול של ${label} שונה, מחפש אחד מחוץ לגבול`;
  return `הגבול של ${label} שונה, ${outside} מחפשים מחוץ לגבול`;
}

/** The searcher who performed the event, as pieces of text: "[07] שם". Empty when someone else did. */
function searcherOf(event: TimelineEvent): Segment[] {
  return event.actor.kind === 'searcher' ? [{ callsign: event.actor.callsign }, ` ${event.actor.name}`] : [];
}

type EventOf<T extends TimelineEvent['type']> = Extract<TimelineEvent, { type: T }>;

/** "[07] שם " before the text, when a searcher performed the event. */
const bySearcher = (event: TimelineEvent, text: string): Segment[] => {
  const who = searcherOf(event);
  return [...who, `${who.length ? ' ' : ''}${text}`];
};

function endedText({ details }: EventOf<'mission.ended'>): string {
  if (details.outcome === 'located') {
    return `המסע הסתיים, הנעדר אותר${details.located ? `, ${foundOnMapText(details.located)}` : ''}`;
  }
  return `המסע הסתיים, החיפוש הופסק${details.reason ? `: ${STOP_REASON_LABELS[details.reason]}` : ''}`;
}

function lkpText({ occurredAt, details: { observedAt, previousObservedAt } }: EventOf<'lkp.changed'>): string {
  if (previousObservedAt === null) return 'נראה לאחרונה נקבע ראשונית';
  // With its day whenever that is not the day of the event, so a last-seen time is never unclear.
  const seen = (iso: string) => timeLabelWithDate(iso, new Date(occurredAt));
  return `נראה לאחרונה עודכן ל-${seen(observedAt)}, קודם ${seen(previousObservedAt)}`;
}

function reportSegments(event: EventOf<'report.submitted'>, label: string): Segment[] {
  const who = searcherOf(event);
  return who.length ? [`${label}, מ-`, ...who] : [label];
}

function contactSegments(event: EventOf<'contact.lost'> | EventOf<'contact.restored'>, label: string): Segment[] {
  const { callsign } = event.subject;
  const who = callsign === null ? [label] : [{ callsign }, ` ${label}`];
  return event.type === 'contact.lost' ? ['אבד קשר עם ', ...who] : ['הקשר עם ', ...who, ' חזר'];
}

function batterySegments(event: EventOf<'battery.low'>, label: string): Segment[] {
  const { callsign } = event.subject;
  const who = callsign === null ? [label] : [{ callsign }, ` ${label}`];
  return ['הסוללה של ', ...who, ` נמוכה, ${event.details.level}%`];
}

function noUpdatesSegments(event: EventOf<'contact.no_updates'>, label: string): Segment[] {
  const { callsign } = event.subject;
  const who = callsign === null ? [label] : [{ callsign }, ` ${label}`];
  return ['אין עדכונים מ-', ...who, ` מאז ${formatEventTime(event.details.lastUpdateAt, false)}`];
}

function gpsLostSegments(event: EventOf<'gps.lost_escalated'>, label: string): Segment[] {
  const { callsign } = event.subject;
  const who = callsign === null ? [label] : [{ callsign }, ` ${label}`];
  return ['אין GPS אצל ', ...who, ` מ-${formatEventTime(event.details.since, false)}`];
}

const sosSegments = (event: EventOf<'sos.activated'>, label: string): Segment[] => [
  ...bySearcher(event, 'הפעיל SOS'),
  ...(event.subject.label === null ? [] : [`, ${label}`]),
];

/** Whose SOS it was, by the SOS the event is about: a commander closed it, so the sender is named. */
export type SosSenderOf = (sosId: string) => { callsign: number; name: string } | undefined;

const sosClosedSegments = (event: EventOf<'sos.closed'>, label: string, senderOf?: SosSenderOf): Segment[] => {
  const sender = event.actor.kind === 'commander' ? senderOf?.(event.subject.id) : undefined;
  const closer = event.actor.kind === 'commander' ? [event.actor.name] : searcherOf(event);
  return [
    ...closer,
    event.actor.kind === 'searcher' ? ' ביטל את ה-SOS' : ' סגר את ה-SOS',
    ...(sender ? [' של ', { callsign: sender.callsign }, ` ${sender.name}`] : []),
    ...(event.subject.label === null ? [] : [`, ${label}`]),
  ];
};

const segmented = (badge: string, segments: Segment[], danger = false): EventView => ({
  badge,
  danger,
  warning: false,
  segments,
  destination: null,
});

function completedText(label: string, ended: number): string {
  if (ended === 0) return `${label} סומן כהושלם`;
  return `${label} סומן כהושלם, ${ended === 1 ? 'משימת חיפוש אחת הסתיימה' : `${ended} משימות חיפוש הסתיימו`}`;
}

function describePolygon(
  event:
    | EventOf<'polygon.created'>
    | EventOf<'polygon.boundary_changed'>
    | EventOf<'polygon.deleted'>
    | EventOf<'polygon.completed'>
    | EventOf<'polygon.reactivated'>,
  label: string,
): EventView {
  switch (event.type) {
    case 'polygon.created':
      return plain('פוליגון', `${label} נוצר`);
    case 'polygon.boundary_changed':
      return plain('פוליגון', boundaryText(label, event.details.searchersOutside));
    case 'polygon.deleted':
      return plain('פוליגון', `${label} נמחק מהמפה`);
    case 'polygon.completed':
      return plain('פוליגון', completedText(label, event.details.endedTasks));
    case 'polygon.reactivated':
      return plain('פוליגון', `${label} הוחזר לפעיל`);
  }
}

function describeAlert(
  event:
    | EventOf<'coverage.threshold_reached'>
    | EventOf<'contact.lost'>
    | EventOf<'contact.restored'>
    | EventOf<'battery.low'>,
  label: string,
): EventView {
  switch (event.type) {
    case 'coverage.threshold_reached':
      return plain('כיסוי', `${label} הגיע ל-${event.details.threshold}% כיסוי`);
    case 'battery.low':
      return segmented('סוללה', batterySegments(event, label));
    default:
      return segmented('קשר', contactSegments(event, label));
  }
}

/** A searcher leaving or re-entering their polygon (UC-S04), and the polygon events. */
const describeRest = (
  event:
    | EventOf<'searcher.left_polygon'>
    | EventOf<'searcher.returned_to_polygon'>
    | EventOf<'polygon.created'>
    | EventOf<'polygon.boundary_changed'>
    | EventOf<'polygon.deleted'>
    | EventOf<'polygon.completed'>
    | EventOf<'polygon.reactivated'>
    | EventOf<'gps.lost_escalated'>
    | EventOf<'contact.no_updates'>
    | EventOf<'search.started'>
    | EventOf<'report.submitted'>
    | EventOf<'sighting.added'>
    | EventOf<'sighting.heatmap_changed'>
    | EventOf<'probability.version_created'>,
  label: string,
): EventView => {
  switch (event.type) {
    case 'search.started':
      return segmented('חיפוש', bySearcher(event, `התחיל חיפוש ב${label}`));
    case 'report.submitted':
      return segmented('דיווח', reportSegments(event, label));
    case 'sighting.added':
      return segmented('תצפית', sightingSegments(event));
    case 'sighting.heatmap_changed':
      return segmented('תצפית', heatmapSegments(event));
    case 'probability.version_created':
      return plain('מפת הסתברות', versionText(event));
    case 'searcher.left_polygon':
    case 'searcher.returned_to_polygon':
      return describePresence(event);
    case 'gps.lost_escalated':
      return segmented('GPS', gpsLostSegments(event, label));
    case 'contact.no_updates':
      return segmented('קשר', noUpdatesSegments(event, label));
    default:
      return describePolygon(event, label);
  }
};

const PAUSE_TEXT = { 'mission.paused': 'המסע הושהה', 'mission.resumed': 'המסע חודש' } as const;

const describeSos = (
  event: EventOf<'sos.activated'> | EventOf<'sos.closed'>,
  label: string,
  senderOf?: SosSenderOf,
): EventView =>
  event.type === 'sos.activated'
    ? segmented('SOS', sosSegments(event, label), true)
    : segmented('SOS', sosClosedSegments(event, label, senderOf), true);

const LIFECYCLE_TYPES = [
  'mission.created',
  'mission.paused',
  'mission.resumed',
  'mission.ended',
  'mission.details_changed',
  'mission.profile_changed',
  'mission.profile_suggested',
  'lkp.changed',
] as const;
type LifecycleEvent = EventOf<(typeof LIFECYCLE_TYPES)[number]>;

const isLifecycleEvent = (event: TimelineEvent): event is LifecycleEvent =>
  LIFECYCLE_TYPES.some((type) => type === event.type);

function describeLifecycle(event: LifecycleEvent, label: string): EventView {
  switch (event.type) {
    case 'mission.created':
      return plain('מסע', `המסע נוצר, ${label}`);
    case 'mission.ended':
      return plain('מסע', endedText(event));
    case 'mission.details_changed':
      return plain('פרטי מסע', detailChangesText(event.details.fields));
    case 'mission.profile_changed':
      return plain('פרופיל נעדר', profileChangesText(event.details.fields, event.details.adopted));
    case 'mission.profile_suggested':
      return plain('פרופיל נעדר', profileSuggestedText(event.details.fields));
    case 'lkp.changed':
      return plain('נראה לאחרונה', lkpText(event));
    default:
      return plain('השהיה', PAUSE_TEXT[event.type]);
  }
}

const labelOf = (event: TimelineEvent): string => event.subject.label ?? '';

/**
 * How an event reads in the Timeline (wireframe Cd14): a badge, its text, and where "מעבר אל" leads. `senderOf` names
 * the sender of a closed SOS, which the event does not carry.
 */
export function describeEvent(event: TimelineEvent, senderOf?: SosSenderOf): EventView {
  return { ...describeText(event, senderOf), destination: DESTINATION_OF[event.type] };
}

function describeText(event: TimelineEvent, senderOf?: SosSenderOf): EventView {
  if (isActivityEvent(event)) return describeActivity(event);
  const label = labelOf(event);
  if (isLifecycleEvent(event)) return describeLifecycle(event, label);
  switch (event.type) {
    case 'coverage.threshold_reached':
    case 'contact.lost':
    case 'contact.restored':
    case 'battery.low':
      return describeAlert(event, label);
    case 'sos.activated':
    case 'sos.closed':
      return describeSos(event, label, senderOf);
    default:
      return describeRest(event, label);
  }
}
