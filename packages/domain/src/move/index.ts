/**
 * A move order: the commander asks an assigned searcher to leave their polygon (decision 140). It is `pending` until the
 * searcher confirms it, then `applied`; the commander or a direct change of the assignment can cancel it, and it is
 * `failed` when it could no longer be done at the time of the confirmation.
 */
export const MOVE_STATUSES = ['pending', 'applied', 'cancelled', 'failed'] as const;
export type MoveStatus = (typeof MOVE_STATUSES)[number];

/** The critical message that carries a move; `polygonName` null sends the searcher back to the rally point. */
export function moveMessage(polygonName: string | null): string {
  const where = polygonName === null ? 'לחזור לנקודת הכינוס' : `לעבור לאזור ${polygonName}`;
  return `עליך ${where}. לאחר האישור החיפוש באזור הנוכחי יסתיים.`;
}

/** Sent when a confirmed move could no longer be done. */
export const MOVE_FAILED_MESSAGE = 'ההעברה לא בוצעה. הישאר באזור הנוכחי, המנהל עודכן.';

/** Sent when a pending move is taken back, so the searcher does not act on the earlier message. */
export const MOVE_CANCELLED_MESSAGE = 'ההוראה לעבור אזור בוטלה. פעל לפי השיבוץ שמופיע באפליקציה.';
