import { SearcherOfflineDetails } from '@trace/schemas';
import { ApiRequestError } from '../../api';

const MESSAGES: Partial<Record<ApiRequestError['code'], string>> = {
  NETWORK_ERROR: 'אין חיבור לשרת. השינוי לא נשמר.',
  NOT_FOUND: 'הפוליגון כבר לא קיים. רעננו את המפה.',
  MISSION_NOT_ACTIVE: 'אפשר לשנות פוליגונים רק כשהמסע פעיל.',
  INVALID_GEOMETRY: 'גבול הפוליגון אינו תקין.',
  POLYGON_HAS_ACTIVE_SEARCHERS: 'אי אפשר למחוק פוליגון שיש בו מחפש פעיל.',
  POLYGON_SEARCHERS_ACTIVE: 'מחפשים התחילו לחפש בפוליגון בינתיים. בדקו את הרשימה ונסו שוב.',
  INVALID_STATUS_CHANGE: 'אפשר להחזיר לפעיל רק פוליגון שהושלם.',
};

/** The Offline searchers a SEARCHER_OFFLINE refusal names (decision 86). */
function offlineNames(details: unknown): string {
  const parsed = SearcherOfflineDetails.safeParse(details);
  const names = parsed.success ? parsed.data.searchers.map((s) => `${s.name} (${s.callsign})`).join(', ') : '';
  return names || 'מחפש';
}

/** Names the Offline searchers a blocked boundary change would leave outside. */
const offlineBlockMessage = (details: unknown) =>
  `אי אפשר לשנות את הגבול: ${offlineNames(details)} לא מקוון ויישאר מחוץ לו. נסו שוב כשהחיבור יחזור.`;

/** A Hebrew message for a failed Completed or back to Active (UC-C07). */
export function statusErrorMessage(error: unknown): string {
  if (error instanceof ApiRequestError && error.code === 'SEARCHER_OFFLINE') {
    const names = offlineNames(error.details);
    const offline = names.includes(', ') ? 'לא מקוונים' : 'לא מקוון';
    return `אי אפשר להשלים את הפוליגון: ${names} ${offline} באמצע חיפוש. נסו שוב כשהחיבור יחזור.`;
  }
  return errorMessage(error);
}

/** A Hebrew message for a failed polygon change. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiRequestError && error.code === 'SEARCHER_OFFLINE') return offlineBlockMessage(error.details);
  return (error instanceof ApiRequestError && MESSAGES[error.code]) || 'השינוי לא נשמר. נסו שוב.';
}

const SIGHTING_MESSAGES: Partial<Record<ApiRequestError['code'], string>> = {
  NETWORK_ERROR: 'אין חיבור לשרת. השינוי לא נשמר.',
  NOT_FOUND: 'התצפית כבר לא קיימת. רעננו את המפה.',
  MISSION_ENDED: 'המסע הסתיים. אי אפשר לשנות נראה לאחרונה ותצפיות.',
  SIGHTING_NOT_LKP_CANDIDATE: 'כבר הוחלט על התצפית, או שהיא אינה מאוחרת מנקודת נראה לאחרונה הנוכחית.',
  SIGHTING_IS_LKP: 'התצפית הפכה לנקודת נראה לאחרונה, ולכן היא אינה רמז.',
};

const ASSIGN_MESSAGES: Partial<Record<ApiRequestError['code'], string>> = {
  NETWORK_ERROR: 'אין חיבור לשרת. השיבוץ לא נשמר.',
  NOT_FOUND: 'המחפש כבר לא במסע. רעננו את הרשימה.',
  POLYGON_NOT_FOUND: 'הפוליגון כבר לא במפה.',
  PARTICIPATION_ENDED: 'המחפש סיים את הפעילות במסע.',
  SEARCHER_OFFLINE: 'המחפש לא מקוון. אפשר להעביר אותו כשיתחבר.',
  MISSION_ENDED: 'המסע הסתיים. אי אפשר לשבץ.',
};

const END_MESSAGES: Partial<Record<ApiRequestError['code'], string>> = {
  NETWORK_ERROR: 'אין חיבור לשרת. ההשתתפות לא הסתיימה.',
  NOT_FOUND: 'המחפש כבר לא במסע. רעננו את הרשימה.',
  SOS_ACTIVE: 'יש למחפש SOS פתוח. סגרו אותו לפני ההוצאה.',
};

/** A Hebrew message for a failed end of participation (UC-C18). */
export function endErrorMessage(error: unknown): string {
  return (error instanceof ApiRequestError && END_MESSAGES[error.code]) || 'ההשתתפות לא הסתיימה. נסו שוב.';
}

/** A Hebrew message for a failed assignment (UC-C09). */
export function assignErrorMessage(error: unknown): string {
  return (error instanceof ApiRequestError && ASSIGN_MESSAGES[error.code]) || 'השיבוץ לא נשמר. נסו שוב.';
}

const UNASSIGN_MESSAGES: Partial<Record<ApiRequestError['code'], string>> = {
  NETWORK_ERROR: 'אין חיבור לשרת. המחפש לא הוסר.',
  NOT_FOUND: 'המחפש כבר לא במסע. רעננו את הרשימה.',
  PARTICIPATION_ENDED: 'המחפש סיים את הפעילות במסע.',
  SEARCHER_OFFLINE: 'המחפש לא מקוון. אפשר להסיר אותו כשיתחבר.',
  MISSION_ENDED: 'המסע הסתיים. אי אפשר לשנות שיבוץ.',
  SOS_ACTIVE: 'יש למחפש SOS פתוח. סגרו אותו לפני ההסרה.',
};

/** A Hebrew message for a failed removal from a polygon (decision 136). */
export function unassignErrorMessage(error: unknown): string {
  return (error instanceof ApiRequestError && UNASSIGN_MESSAGES[error.code]) || 'המחפש לא הוסר. נסו שוב.';
}

/** A Hebrew message for a failed sighting or LKP change. */
export function sightingErrorMessage(error: unknown): string {
  return (error instanceof ApiRequestError && SIGHTING_MESSAGES[error.code]) || 'השינוי לא נשמר. נסו שוב.';
}

const MESSAGE_MESSAGES: Partial<Record<ApiRequestError['code'], string>> = {
  NETWORK_ERROR: 'אין חיבור לשרת. ההודעה לא נשלחה.',
  MISSION_ENDED: 'המסע הסתיים. אי אפשר לשלוח הודעות.',
  NO_RECIPIENTS: 'אין מחפשים פעילים ביעד שנבחר.',
  POLYGON_NOT_FOUND: 'הפוליגון כבר לא במפה.',
  PARTICIPATION_ENDED: 'המחפש סיים את הפעילות במסע.',
  NOT_FOUND: 'המחפש כבר לא במסע. רעננו את הרשימה.',
};

/** A Hebrew message for a failed send (UC-C12). */
export function messageErrorMessage(error: unknown): string {
  return (error instanceof ApiRequestError && MESSAGE_MESSAGES[error.code]) || 'ההודעה לא נשלחה. נסו שוב.';
}

const REPORT_MESSAGES: Partial<Record<ApiRequestError['code'], string>> = {
  NETWORK_ERROR: 'אין חיבור לשרת. השינוי לא נשמר.',
  NOT_FOUND: 'הדיווח כבר לא קיים. רעננו את הרשימה.',
  MISSION_ENDED: 'המסע הסתיים. אי אפשר לשנות דיווחים.',
  FORBIDDEN: 'אין הרשאה לשנות את הדיווח.',
  VALIDATION_ERROR: 'הדיווח אינו תקין. בדקו את הסוג והתיאור.',
};

/** A Hebrew message for a failed report change: Handled, edit or delete (UC-C11). */
export function reportErrorMessage(error: unknown): string {
  return (error instanceof ApiRequestError && REPORT_MESSAGES[error.code]) || 'השינוי לא נשמר. נסו שוב.';
}

const SOS_MESSAGES: Partial<Record<ApiRequestError['code'], string>> = {
  NETWORK_ERROR: 'אין חיבור לשרת. ה-SOS לא נסגר.',
  NOT_FOUND: 'קריאת ה-SOS כבר לא קיימת. רעננו את הרשימה.',
  FORBIDDEN: 'אין הרשאה לסגור את ה-SOS.',
};

/** A Hebrew message for a failed SOS close (UC-C14). */
export function sosErrorMessage(error: unknown): string {
  return (error instanceof ApiRequestError && SOS_MESSAGES[error.code]) || 'ה-SOS לא נסגר. נסו שוב.';
}
