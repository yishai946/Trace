import { formatCallsign } from '@trace/domain';
import { SearcherOfflineDetails } from '@trace/schemas';
import { ApiRequestError } from '../../api';

const MESSAGES: Partial<Record<ApiRequestError['code'], string>> = {
  NETWORK_ERROR: 'אין חיבור לשרת. המסלולים לא נשמרו.',
  NOT_FOUND: 'הפוליגון כבר לא קיים. רעננו את המפה.',
  MISSION_NOT_ACTIVE: 'אפשר לחלק למסלולים רק כשהמסע פעיל.',
  MISSION_ENDED: 'המסע הסתיים. אי אפשר לחלק למסלולים.',
  NO_WALKABLE_GROUND:
    'בפוליגון לא נשאר מספיק שטח שאפשר ללכת בו (מים, שיפוע תלול או שטח שכבר נסרק) כדי לתת מסלול לכל מחפש.',
  TOO_FEW_SEARCHERS: 'צריך לפחות מחפש אחד משובץ לפוליגון.',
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
