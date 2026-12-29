import { LOW_BATTERY_PERCENT } from '@trace/domain';

/** The level the searcher is warned about (decision 45). */
export const isLowBattery = (level: number | null | undefined) =>
  typeof level === 'number' && level < LOW_BATTERY_PERCENT;

/** Said wherever information saved on the phone shows because the server cannot be reached (UC-F04). */
export const NOT_UP_TO_DATE = 'מוצג מידע שנשמר במכשיר. ייתכן שהוא לא מעודכן.';

/** Said while the phone has no connection: what the searcher records waits on the phone (UC-F04, UC-F09, UC-S03). */
export const OFFLINE = 'אין חיבור. המסלול, הדיווחים והתצפיות נשמרים בטלפון ויישלחו כשהחיבור יחזור.';

/** The gentle reminder of #606: a suggestion, since the searcher in the field knows the ground better. */
export const OFF_ROUTE = 'התרחקתם מהמסלול שלכם. כדאי לחזור אליו אם השטח מאפשר.';

type Warning = { text: string; action: null; dismissible?: boolean };

/** The last of the warnings, none of them urgent: the route reminder, no connection, then saved information. */
function quietWarning(input: { offRoute: boolean; offline: boolean; notUpToDate: boolean }): Warning | null {
  if (input.offRoute) return { text: OFF_ROUTE, action: null, dismissible: true };
  if (input.offline) return { text: OFFLINE, action: null };
  return input.notUpToDate ? { text: NOT_UP_TO_DATE, action: null } : null;
}

/**
 * The warning on the map when nothing more urgent shows. Leaving the polygon comes first, a safety matter that stays
 * while it lasts and clears on return (UC-S04); then a "הנעדר אותר" report that waits on the phone (the commander has
 * not heard the person was found, UC-F09), then a lost GPS (decision 42), then a low battery (decision 45), then the
 * reminder to keep to the scan route (#606), which the searcher can dismiss, then no connection, then saved mission
 * information shown without a connection (UC-F04). A mission paused or ended by the commander is said by the sheet
 * under the map, and only there (#1144).
 */
export function mapWarning({
  gpsLost,
  locatedWaiting,
  notUpToDate = false,
  offline = false,
  batteryLevel,
  outsidePolygon = false,
  offRoute = false,
}: {
  gpsLost: boolean;
  locatedWaiting: boolean;
  notUpToDate?: boolean;
  /** The phone has no connection. */
  offline?: boolean;
  /** The phone's battery in percent while tracking; null otherwise. */
  batteryLevel?: number | null;
  outsidePolygon?: boolean;
  /** The searcher walked away from their scan route and has not dismissed the reminder (#606). */
  offRoute?: boolean;
}): Warning | null {
  if (outsidePolygon) {
    return { text: 'יצאתם מגבול הפוליגון שלכם. יש לחזור לתוך האזור או לפנות למנהל.', action: null };
  }
  if (locatedWaiting) {
    return { text: 'דיווח "הנעדר אותר" עדיין לא הגיע למנהל. הוא יישלח אוטומטית כשהחיבור יחזור.', action: null };
  }
  if (gpsLost) {
    return { text: 'ה-GPS לא זמין: המסלול לא נרשם. יש להפעיל את שירותי המיקום בטלפון.', action: null };
  }
  if (isLowBattery(batteryLevel)) {
    return { text: 'הסוללה נמוכה: יש לחבר מטען או לחזור לנקודת הכינוס.', action: null };
  }
  return quietWarning({ offRoute, offline, notUpToDate });
}
