import { isolate, ltr } from '../../i18n/rtl';
import { detailChangesText } from '@trace/domain';
import type { MissionEvent, MissionPolygon } from '@trace/schemas';
import { routes } from '../../navigation/routes';
import type { FieldAlert } from '..';

/** What a mission event does to the alerts: raise one, withdraw one, or nothing (null). */
export type AlertChange = { raise: FieldAlert } | { dismiss: string };

/** What the phone already knows, which decides whether an event is news. */
export interface AlertContext {
  ownParticipantId: string | undefined;
  /** The polygon the searcher is assigned to, if any. */
  ownPolygonId: string | null | undefined;
  /** The ids of the messages already in the phone's list. */
  knownMessageIds: ReadonlySet<string>;
  /** The mission's polygons as the phone had them before this event; undefined when never read. */
  cachedPolygons: MissionPolygon[] | undefined;
}

const MESSAGE_TITLES = {
  critical: 'הודעה קריטית מהמנהל',
  important: 'הודעה חשובה מהמנהל',
  normal: 'הודעה חדשה מהמנהל',
};

/** What is said when the boundary of the searcher's own polygon changed, in an alert or a notification. */
export function boundaryNews(polygon: MissionPolygon): FieldAlert {
  return {
    id: `boundary-${polygon.id}`,
    kind: 'boundary',
    title: 'גבול הפוליגון שלך עודכן',
    text: `הגבול של פוליגון ${polygon.name} השתנה. בדקו את האזור במפה.`,
    href: routes.map,
  };
}

/** The alert for a change of the boundary of the searcher's own polygon; coverage and name saves are not news. */
function boundaryAlert(polygon: MissionPolygon, ctx: AlertContext): FieldAlert | null {
  if (polygon.id !== ctx.ownPolygonId) return null;
  const before = ctx.cachedPolygons?.find((p) => p.id === polygon.id);
  if (!before || JSON.stringify(before.geometry) === JSON.stringify(polygon.geometry)) return null;
  return boundaryNews(polygon);
}

/**
 * The in-app alert a live mission event calls for. An SOS another searcher sent to this one (decision 98) and the
 * commander's significant change of the details (UC-C03 step 4) each raise one; closing the SOS withdraws its alert.
 * The searcher's own SOS has its own screen and raises none. A message from the commander (UC-C12), a new LKP and a
 * change of the boundary of the searcher's own polygon raise one too, so the searcher does not miss them.
 */
export function alertFromEvent(event: MissionEvent, ctx: AlertContext): AlertChange | null {
  const ownParticipantId = ctx.ownParticipantId;
  if (event.type === 'sos.saved') {
    const { sos } = event;
    const id = `sos-${sos.id}`;
    if (sos.sender.participantId === ownParticipantId) return null;
    if (sos.status !== 'active') return { dismiss: id };
    const where = sos.polygon ? ` בפוליגון ${isolate(sos.polygon.name)}` : '';
    const note = sos.message ? `: ${isolate(sos.message)}` : '.';
    const text = `${isolate(sos.sender.name)} (${ltr(sos.sender.callsign)}) הפעיל SOS${where}${note}`;
    // The SOS screen shows the searcher's own SOS only, so the alert itself carries what the recipient needs.
    return { raise: { id, kind: 'sos', title: 'SOS ממחפש אחר', text, href: null } };
  }
  if (event.type === 'message.received') {
    const { message } = event;
    if (ctx.knownMessageIds.has(message.id)) return null;
    return {
      raise: {
        id: `message-${message.id}`,
        kind: 'message',
        title: MESSAGE_TITLES[message.urgency],
        text: message.body,
        href: routes.messages,
      },
    };
  }
  if (event.type === 'lkp.changed') {
    return {
      raise: { id: 'lkp', kind: 'lkp', title: 'ה-LKP עודכן', text: 'המיקום החדש מסומן במפה.', href: routes.map },
    };
  }
  if (event.type === 'polygon.saved') {
    const alert = boundaryAlert(event.polygon, ctx);
    return alert && { raise: alert };
  }
  if (event.type === 'mission.updated' && event.changedFields) {
    return {
      raise: {
        id: `details-${event.mission.updatedAt}`,
        kind: 'details',
        title: 'פרטי הנעדר עודכנו',
        text: detailChangesText(event.changedFields),
        // The details screen does not show the mission name, so a change of the name alone has nowhere to open.
        href: event.changedFields.length === 1 && event.changedFields[0] === 'name' ? null : routes.missingPerson,
      },
    };
  }
  return null;
}
