import { COVERAGE_ALERT_THRESHOLDS, LOW_BATTERY_PERCENT } from '@trace/domain';
import type { MissionPolygon, Participant, TimelineEvent } from '@trace/schemas';
import { outsideSearchers } from '../outsideSearchers';
import { isSearching } from '../participantStatus';

/** One thing the commander should look at now (UC-S04, UC-S02). */
export interface SafetyWarning {
  key: string;
  /** What kind of warning, in words: names the alert for a screen reader. */
  title: string;
  /** The searcher to open; null for a polygon's warning. */
  participantId: string | null;
  callsign: number | null;
  /** The searcher or the polygon. */
  name: string;
  message: string;
  /** Since when (ISO), when it is known. */
  since: string | null;
}

interface Sources {
  events: TimelineEvent[];
  participants: Participant[];
  polygons: MissionPolygon[];
  /** An ended mission has no Coverage left to act on; safety warnings of searchers still listed show as before. */
  missionEnded?: boolean;
}

type SearcherState = Pick<SafetyWarning, 'title' | 'message' | 'since'> & { kind: string };

function forSearcher(p: Participant, { kind, ...state }: SearcherState): SafetyWarning {
  return { key: `${kind}:${p.id}`, participantId: p.id, callsign: p.callsign, name: p.name, ...state };
}

function outsideWarnings({ events, participants }: Sources): SafetyWarning[] {
  return outsideSearchers(events, participants).map((s) => ({
    key: `outside:${s.participantId}`,
    title: 'מחפש מחוץ לפוליגון',
    participantId: s.participantId,
    callsign: s.callsign,
    name: s.name,
    message: `מחוץ ל${s.polygonName}, ${s.meters} מ׳ מהגבול ביציאה`,
    since: s.since,
  }));
}

/**
 * GPS unavailable (UC-S04, decision 42): the warning shows at once, like the battery; once the escalation event says
 * it lasted too long the warning is more urgent. It is gone when the GPS is back.
 */
function gpsWarnings({ events, participants }: Sources): SafetyWarning[] {
  return participants.flatMap((p) => {
    const since = p.gpsUnavailableSince;
    if (since === null) return [];
    const escalated = events.some(
      (e) => e.type === 'gps.lost_escalated' && e.subject.id === p.id && Date.parse(e.occurredAt) >= Date.parse(since),
    );
    const state = escalated
      ? { kind: 'gps', title: 'GPS אבד', message: 'ללא GPS זמן רב', since }
      : { kind: 'gps', title: 'GPS לא זמין', message: 'אין GPS', since };
    return [forSearcher(p, state)];
  });
}

/** No update since the one the "lost contact" event names (decision 44): a newer update clears it. */
function contactWarnings({ events, participants }: Sources): SafetyWarning[] {
  return participants.flatMap((p) => {
    const since = p.lastUpdateAt;
    const silent =
      since !== null &&
      events.some(
        (e) =>
          e.type === 'contact.no_updates' &&
          e.subject.id === p.id &&
          Date.parse(e.details.lastUpdateAt) === Date.parse(since),
      );
    return silent ? [forSearcher(p, { kind: 'contact', title: 'אבד קשר', message: 'אין עדכונים', since })] : [];
  });
}

function batteryWarnings({ participants }: Sources): SafetyWarning[] {
  return participants.flatMap((p) => {
    if (!p.battery || p.battery.level >= LOW_BATTERY_PERCENT) return [];
    const message = `סוללה נמוכה, ${p.battery.level}%`;
    return [forSearcher(p, { kind: 'battery', title: 'סוללה נמוכה', message, since: null })];
  });
}

/** A polygon that reached 80% or 90% (decision 55) and was not completed yet; the highest threshold reached. */
function coverageWarnings({ polygons, missionEnded }: Sources): SafetyWarning[] {
  if (missionEnded) return [];
  return polygons.flatMap((polygon) => {
    const { coverage } = polygon;
    if (polygon.status === 'completed' || coverage === null) return [];
    const threshold = COVERAGE_ALERT_THRESHOLDS.filter((t) => coverage >= t).at(-1);
    if (threshold === undefined) return [];
    return [
      {
        key: `coverage:${polygon.id}:${threshold}`,
        title: 'כיסוי פוליגון',
        participantId: null,
        callsign: null,
        name: polygon.name,
        message: `הכיסוי עבר ${threshold}%`,
        since: null,
      },
    ];
  });
}

/**
 * Everything to warn about now, most urgent first. A searcher whose activity ended is not warned about, and the
 * device warnings (GPS, contact, battery) concern only searchers who are searching: a phone outside a search is idle.
 */
export function safetyWarnings(sources: Sources): SafetyWarning[] {
  const active = { ...sources, participants: sources.participants.filter((p) => p.status !== 'ended') };
  const searching = { ...active, participants: active.participants.filter(isSearching) };
  return [
    outsideWarnings(active),
    gpsWarnings(searching),
    contactWarnings(searching),
    batteryWarnings(searching),
    coverageWarnings(active),
  ].flat();
}
