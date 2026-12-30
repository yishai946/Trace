import type { ExcludedReason, PlanGap, PlanLine, PlanWarning, UnassignedReason } from '@trace/domain';
import { formatLength } from '../../map/measure';

export const EXCLUDED_TEXT: Record<ExcludedReason, string> = {
  sos: 'SOS פעיל',
  ended: 'סיים פעילות',
  paused: 'בהשהיה',
  offline: 'משובץ ולא מקוון',
  pending: 'ממתין לאישור העברה',
};

export const UNASSIGNED_TEXT: Record<UnassignedReason, string> = {
  no_areas: 'אין אזור חיפוש פתוח',
  all_manned: 'כל האזורים מאוישים',
  steep_alone: 'לא נשלח לבד לשטח תלול',
  keeps_area: 'נשאר באזור שלו',
};

export const WARNING_TEXT: Record<PlanWarning, string> = {
  no_location: 'אין מיקום',
  stale_location: 'מיקום ישן',
  low_battery: 'סוללה חלשה',
  searching: 'באמצע חיפוש',
  alone_on_steep: 'לבד בשטח תלול',
};

export const GAP_TEXT: Record<PlanGap, string> = {
  terrain: 'חסרים נתוני שטח בחלק מהאזורים',
  probability: 'אין מפת הסתברות',
};

const PRIORITY_TEXT = { high: 'עדיפות גבוהה', normal: '', low: 'עדיפות נמוכה' } as const;

/** Why this area, in one short line: how important it is, how the profile suits it and how far it is. */
export function reasonText(line: PlanLine): string {
  return [
    line.priority ? PRIORITY_TEXT[line.priority] : '',
    line.fit?.reasons[0] ?? (line.fit ? '' : 'אין פרופיל'),
    line.distanceMeters === null
      ? ''
      : line.distanceMeters < 1
        ? 'כבר באזור'
        : `${formatLength(line.distanceMeters)} משם`,
  ]
    .filter(Boolean)
    .join(' · ');
}
