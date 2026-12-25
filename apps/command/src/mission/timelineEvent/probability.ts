import type { ProbabilityLocated, TimelineEvent } from '@trace/schemas';
import { percentOf } from '../../map/probability/percent';

const REASON_TEXT = {
  lkp_changed: 'נראה לאחרונה עודכן',
  profile_changed: 'פרופיל הנעדר השתנה',
  clues_changed: 'רמז במפת החום השתנה',
  terrain_ready: 'נתוני התבליט הגיעו',
} as const;

/** "גרסה 3 של מפת ההסתברות חושבה: נראה לאחרונה עודכן, רמז במפת החום השתנה". */
export function versionText({ details }: Extract<TimelineEvent, { type: 'probability.version_created' }>): string {
  return `גרסה ${details.version} של מפת ההסתברות חושבה: ${details.reasons.map((reason) => REASON_TEXT[reason]).join(', ')}`;
}

/** Where the find stood on the last map, in a few words: "בתוך האזור שמחזיק 62% מההסתברות". */
export function foundOnMapText(located: ProbabilityLocated): string {
  if (!located.insideMap || located.containment === null) return 'מחוץ לגבולות מפת ההסתברות';
  return `בתוך האזור שמחזיק ${percentOf(located.containment)} מההסתברות`;
}
