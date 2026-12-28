import { formatCallsign } from '@trace/domain';
import { SearcherOfflineDetails } from '@trace/schemas';
import { ApiRequestError } from '../../api';

const MESSAGES: Partial<Record<ApiRequestError['code'], string>> = {
  NETWORK_ERROR: 'אין חיבור לשרת. המסלולים לא נשמרו.',
  NOT_FOUND: 'הפוליגון כבר לא קיים. רעננו את המפה.',
  MISSION_NOT_ACTIVE: 'אפשר לחלק למסלולים רק כשהמסע פעיל.',
  MISSION_ENDED: 'המסע הסתיים. אי אפשר לחלק למסלולים.',
  NO_WALKABLE_GROUND: 'בפוליגון אין מספיק שטח שאפשר ללכת בו (מים או שיפוע תלול) כדי לחלק מסלול לכל מחפש.',
  TOO_FEW_SEARCHERS: 'צריך לפחות שני מחפשים משובצים לפוליגון.',
  VALIDATION_ERROR: 'השיבוץ או הגבול השתנו בינתיים. הציעו חלוקה מחדש.',
};

/** A Hebrew message for a failed proposal or approval of scan routes. */
export function scanRoutesError(error: unknown): string {
  if (error instanceof ApiRequestError && error.code === 'SEARCHER_OFFLINE') {
    const parsed = SearcherOfflineDetails.safeParse(error.details);
    const names = parsed.success
      ? parsed.data.searchers.map((s) => `${formatCallsign(s.callsign)} ${s.name}`).join(', ')
      : '';
    return `${names || 'מחפש'} לא מקוון. אי אפשר לשנות את המשימה עד שיחזור.`;
  }
  return (error instanceof ApiRequestError && MESSAGES[error.code]) || 'הפעולה נכשלה. נסו שוב.';
}
