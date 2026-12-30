import type { MissionStatus } from '@trace/domain';
import type { MissionEvent, OwnParticipation } from '@trace/schemas';
import { isolate } from '../../i18n/rtl';
import { alertFromEvent, type AlertContext } from '../../alerts/fromEvent';
import { routes } from '../../navigation/routes';
import { nextNotice, type AssignmentNotice } from '../../state/session/notice';
import type { FieldNotification } from '../center';

/** What the phone already knows, which decides whether an event is news. */
export interface NotificationContext extends AlertContext {
  /** When the event arrived; the time of the notification, since most events carry none. */
  now: string;
  /** The searcher's participation as the phone had it before this event. */
  participation: OwnParticipation | null | undefined;
  /** The searcher pressed "סיימתי פעילות": the end that follows is theirs, not the commander's. */
  selfFinishing: boolean;
  /** The mission's status as the phone had it before this event; undefined when the mission was never read. */
  missionStatus: MissionStatus | undefined;
}

/** The alerts that repeat with the same id (a new LKP, another change of the boundary) are a new notification each time. */
const REPEATING: ReadonlySet<FieldNotification['kind']> = new Set(['lkp', 'boundary']);

function fromAlert(event: MissionEvent, ctx: NotificationContext): FieldNotification[] {
  const alert = alertFromEvent(event, ctx);
  if (!alert || !('raise' in alert)) return [];
  const { id, kind, title, text, href } = alert.raise;
  return [{ id: REPEATING.has(kind) ? `${id}@${ctx.now}` : id, kind, title, text, href, occurredAt: ctx.now }];
}

const ASSIGNMENT_TITLES: Record<AssignmentNotice['kind'], string> = {
  assigned: 'שובצת לפוליגון',
  moved: 'הועברת לפוליגון',
  resumed: 'החיפוש חודש',
  unassigned: 'השיבוץ שלך בוטל',
  ended: 'הפעילות שלך הסתיימה',
};

/** The commander assigned, moved, resumed, unassigned or ended the searcher (UC-C09, UC-C15, UC-C18). */
export function participationNotifications(
  before: OwnParticipation | null | undefined,
  after: OwnParticipation,
  ctx: Pick<NotificationContext, 'now' | 'selfFinishing' | 'cachedPolygons'>,
): FieldNotification[] {
  const { id, callsign, status, polygonId, taskStatus } = after;
  const notice = nextNotice({
    before: before ?? null,
    after: { id, callsign, status, polygonId, taskStatus },
    current: null,
    selfFinishing: ctx.selfFinishing,
  });
  if (!notice) return [];
  const polygon = ctx.cachedPolygons?.find((p) => p.id === notice.polygonId);
  const text = {
    assigned: polygon ? `פוליגון ${isolate(polygon.name)}` : 'פוליגון חדש',
    moved: polygon ? `פוליגון ${isolate(polygon.name)}` : 'פוליגון אחר',
    resumed: 'יש ללחוץ על התחלת חיפוש כדי להמשיך.',
    unassigned: 'המתן לשיבוץ חדש מהמנהל.',
    ended: 'המנהל סיים את הפעילות שלך במסע.',
  }[notice.kind];
  return [
    {
      id: `assignment-${notice.kind}@${ctx.now}`,
      kind: 'assignment',
      title: ASSIGNMENT_TITLES[notice.kind],
      text,
      href: routes.map,
      occurredAt: ctx.now,
    },
  ];
}

function fromParticipation(event: MissionEvent, ctx: NotificationContext): FieldNotification[] {
  return event.type === 'participant.updated'
    ? participationNotifications(ctx.participation, event.participant, ctx)
    : [];
}

const MISSION_CHANGES: Partial<Record<MissionStatus, { title: string; text: string }>> = {
  paused: { title: 'המסע הושהה', text: 'המנהל השהה את המסע. החיפוש יימשך כשיחודש.' },
  ended_located: { title: 'המסע הסתיים: הנעדר אותר', text: 'המנהל סיים את המסע כי הנעדר אותר.' },
  ended_stopped: { title: 'המסע הופסק', text: 'המנהל הפסיק את המסע.' },
};

/** The commander paused, resumed, ended or stopped the mission (UC-C15, UC-C16, UC-C17). */
export function missionStatusNotifications(
  before: MissionStatus | undefined,
  status: MissionStatus,
  now: string,
): FieldNotification[] {
  if (before === undefined || status === before) return [];
  const change = status === 'active' ? { title: 'המסע חודש', text: 'המנהל חידש את המסע.' } : MISSION_CHANGES[status];
  if (!change) return [];
  return [{ id: `mission-${status}@${now}`, kind: 'mission', ...change, href: routes.map, occurredAt: now }];
}

function fromMissionStatus(event: MissionEvent, ctx: NotificationContext): FieldNotification[] {
  return event.type === 'mission.updated'
    ? missionStatusNotifications(ctx.missionStatus, event.mission.status, ctx.now)
    : [];
}

/**
 * The notifications a live mission event calls for, in the order to add them. The searcher's alerts (a message, a new
 * LKP, a change of the details or of their polygon, an SOS sent to them) come first, then what the commander did to
 * the searcher (assigned, moved, resumed, ended) and to the mission (paused, resumed, ended, stopped).
 */
export function notificationsFromEvent(event: MissionEvent, ctx: NotificationContext): FieldNotification[] {
  return [...fromAlert(event, ctx), ...fromParticipation(event, ctx), ...fromMissionStatus(event, ctx)];
}
