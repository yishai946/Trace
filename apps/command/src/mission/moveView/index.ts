import type { MissionPolygon, MoveLine, MoveOrder, Participant, Sos } from '@trace/schemas';
import { ApiRequestError } from '../../api';

/** The choice that leaves a searcher where they are, and the one that sends them to the rally point. */
export const STAY = '';
export const TO_RALLY = 'rally';

/** Why this searcher cannot be moved now, or null. */
export function moveBlock(participant: Participant, sos: readonly Sos[]): string | null {
  if (sos.some((alert) => alert.status === 'active' && alert.sender.participantId === participant.id))
    return 'SOS פעיל';
  return participant.offline ? 'לא מקוון' : null;
}

/** Where a searcher of `from` can be sent: the other areas that are not Completed, or the rally point. */
export function moveOptions(polygons: readonly MissionPolygon[], from: string) {
  return [
    ...polygons.filter((p) => p.id !== from && p.status !== 'completed').map((p) => ({ id: p.id, label: p.name })),
    { id: TO_RALLY, label: 'חזרה לנקודת הכינוס' },
  ];
}

/** The lines to send for the choices made. */
export function moveLines(choices: Readonly<Record<string, string>>): MoveLine[] {
  return Object.entries(choices)
    .filter(([, choice]) => choice !== STAY)
    .map(([participantId, choice]) => ({ participantId, polygonId: choice === TO_RALLY ? null : choice }));
}

const REQUEST_MESSAGES: Partial<Record<ApiRequestError['code'], string>> = {
  NETWORK_ERROR: 'אין חיבור לשרת. אף מחפש לא הועבר.',
  SEARCHER_OFFLINE: 'אחד המחפשים לא מקוון. אף מחפש לא הועבר.',
  SOS_ACTIVE: 'לאחד המחפשים יש SOS פעיל. אף מחפש לא הועבר.',
  POLYGON_NOT_FOUND: 'האזור כבר לא במפה. אף מחפש לא הועבר.',
  INVALID_STATUS_CHANGE: 'האזור הושלם בינתיים. אף מחפש לא הועבר.',
  PARTICIPATION_ENDED: 'אחד המחפשים סיים את הפעילות. אף מחפש לא הועבר.',
  MISSION_ENDED: 'המסע הסתיים. אי אפשר להעביר.',
};

export const moveErrorMessage = (error: unknown) =>
  (error instanceof ApiRequestError && REQUEST_MESSAGES[error.code]) || 'ההעברה לא נשלחה. נסו שוב.';

const FAILURES: Record<string, string> = {
  SOS_ACTIVE: 'יש SOS פעיל',
  POLYGON_NOT_FOUND: 'האזור נמחק',
  PARTICIPATION_ENDED: 'הפעילות הסתיימה',
  INVALID_STATUS_CHANGE: 'האזור הושלם',
  MISSION_ENDED: 'המסע הסתיים',
};

/** One searcher's move in words: where to, and how far the message got. */
export function moveStatusText(order: MoveOrder, polygons: readonly MissionPolygon[]): string {
  const target =
    order.toPolygonId === null
      ? 'לנקודת הכינוס'
      : `לאזור ${polygons.find((p) => p.id === order.toPolygonId)?.name ?? 'שנמחק'}`;
  if (order.status === 'failed') {
    return `ההעברה ${target} לא בוצעה: ${FAILURES[order.failure ?? ''] ?? 'השינוי נדחה'}`;
  }
  const reached = order.readAt ? 'קרא, טרם אישר' : order.deliveredAt ? 'קיבל, טרם אישר' : 'טרם קיבל';
  return `ממתין לאישור ${target} (${reached})`;
}
