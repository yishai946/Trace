import { formatCallsign, isCriticalReport } from '@trace/domain';
import type { MissionEvent, TimelineEvent } from '@trace/schemas';
import type { AppNotification } from '../types';

const searcher = (callsign: number, name: string) => `${formatCallsign(callsign)} ${name}`;

/**
 * The notification a realtime event raises for the commander, or null when it raises none: a closed SOS, a report
 * that is not a new "located" one, a sighting the commander entered or already decided, any other event. The id is
 * the event's subject, so a repeated or edited event never makes a second notification. `receivedAt` stands in for
 * the time of an event that carries none.
 */
export function notificationFromEvent(event: MissionEvent, receivedAt: string): AppNotification | null {
  const { missionId } = event;
  switch (event.type) {
    case 'sos.saved': {
      const { sos } = event;
      if (sos.status !== 'active') return null;
      const where = sos.polygon ? `, ${sos.polygon.name}` : '';
      return {
        id: `sos:${sos.id}`,
        missionId,
        kind: 'sos',
        severity: 'critical',
        title: `SOS מ-${searcher(sos.sender.callsign, sos.sender.name)}`,
        detail: `${sos.message ?? 'ללא הודעה'}${where}`,
        occurredAt: sos.activatedAt,
        target: { view: 'sos', id: sos.id },
      };
    }
    case 'report.saved': {
      const { report } = event;
      if (!isCriticalReport(report) || report.reportedBy.role === 'commander') return null;
      const { callsign, name } = report.reportedBy;
      return {
        id: `report:${report.id}`,
        missionId,
        kind: 'located',
        severity: 'critical',
        title: 'דווח שהנעדר אותר',
        detail: `${callsign === null ? name : searcher(callsign, name)}: ${report.text}`,
        occurredAt: report.createdAt,
        target: { view: 'reports', id: report.id },
      };
    }
    case 'sighting.saved':
      return sightingNotification(event);
    case 'participant.joined': {
      const { participant } = event;
      return {
        id: `joined:${participant.id}`,
        missionId,
        kind: 'joined',
        severity: 'info',
        title: 'מחפש הצטרף למסע',
        detail: searcher(participant.callsign, participant.name),
        occurredAt: receivedAt,
        target: { view: 'searchers' },
      };
    }
    case 'timeline.recorded':
      return warningNotification(event.event);
    default:
      return null;
  }
}

/** A sighting a searcher or witness made that no one has decided on yet (UC-C04). */
function sightingNotification({
  missionId,
  sighting,
}: Extract<MissionEvent, { type: 'sighting.saved' }>): AppNotification | null {
  if (sighting.reportedBy.role === 'commander' || sighting.lkpDecision !== null) return null;
  const { callsign, name } = sighting.reportedBy;
  return {
    id: `sighting:${sighting.id}`,
    missionId,
    kind: 'sighting',
    severity: 'info',
    title: `תצפית חדשה מס׳ ${sighting.number}`,
    detail: `${callsign === null ? name : searcher(callsign, name)}${sighting.description ? `: ${sighting.description}` : ''}`,
    occurredAt: sighting.createdAt,
    target: { view: 'sighting', id: sighting.id },
  };
}

/** A safety warning of the system (UC-S04): the searcher left their polygon, the battery is low, the GPS is lost. */
function warningNotification(event: TimelineEvent): AppNotification | null {
  const { callsign, label } = event.subject;
  const who = typeof callsign === 'number' ? searcher(callsign, label ?? '') : (label ?? '');
  const base = {
    id: `warning:${event.id}`,
    missionId: event.missionId,
    kind: 'warning',
    occurredAt: event.occurredAt,
    target: { view: 'searchers' },
  } as const;
  switch (event.type) {
    case 'searcher.left_polygon':
      return {
        ...base,
        severity: 'critical',
        title: 'מחפש מחוץ לפוליגון',
        detail: `${who}: ביציאה ${event.details.meters} מ׳ מחוץ ל${event.details.polygonName}`,
      };
    case 'battery.low':
      return { ...base, severity: 'info', title: 'סוללה חלשה', detail: `${who}: ${event.details.level}%` };
    case 'gps.lost_escalated':
      return { ...base, severity: 'critical', title: 'GPS אבד', detail: `${who}: ללא GPS זמן רב` };
    default:
      return null;
  }
}

/**
 * The id of the notification an event settles, or null: the SOS was closed, or the report is handled, no longer a
 * "located" one, or deleted. That notification stays in the list, marked as handled.
 */
export function resolvedNotificationId(event: MissionEvent): string | null {
  switch (event.type) {
    case 'sos.saved':
      return event.sos.status === 'active' ? null : `sos:${event.sos.id}`;
    case 'report.saved':
      return isCriticalReport(event.report) ? null : `report:${event.report.id}`;
    case 'report.deleted':
      return `report:${event.reportId}`;
    default:
      return null;
  }
}
