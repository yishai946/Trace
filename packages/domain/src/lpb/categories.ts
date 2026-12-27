/** The groups the book's categories fall into, for the picker in Command. */
export type LpbGroup = 'child' | 'recreation' | 'vehicle' | 'condition' | 'work' | 'other';

export interface LpbCategoryInfo {
  id: string;
  nameHe: string;
  group: LpbGroup;
}

/**
 * Subject categories of Koester's Lost Person Behavior, by stable id (the keys of the book data). The Hebrew names
 * and groups are ours; the numbers per category come from `koester.json`.
 */
export const LPB_CATEGORY_INFO: readonly LpbCategoryInfo[] = [
  { id: 'abduction', nameHe: 'חטיפה', group: 'other' },
  { id: 'aircraft', nameHe: 'התרסקות כלי טיס', group: 'vehicle' },
  { id: 'angler', nameHe: 'דייג', group: 'recreation' },
  { id: 'atv', nameHe: 'טרקטורון (ATV)', group: 'vehicle' },
  { id: 'autistic', nameHe: 'אוטיזם', group: 'condition' },
  { id: 'camper', nameHe: 'מבלה בקמפינג', group: 'recreation' },
  { id: 'caver', nameHe: 'מטייל במערות', group: 'recreation' },
  { id: 'child-1-3', nameHe: 'ילד בן 1–3', group: 'child' },
  { id: 'child-4-6', nameHe: 'ילד בן 4–6', group: 'child' },
  { id: 'child-7-9', nameHe: 'ילד בן 7–9', group: 'child' },
  { id: 'child-10-12', nameHe: 'ילד בן 10–12', group: 'child' },
  { id: 'youth-13-15', nameHe: 'נער בן 13–15', group: 'child' },
  { id: 'climber', nameHe: 'מטפס', group: 'recreation' },
  { id: 'dementia', nameHe: 'דמנציה (אלצהיימר)', group: 'condition' },
  { id: 'despondent', nameHe: 'מצוקה נפשית (חשש לפגיעה עצמית)', group: 'condition' },
  { id: 'gatherer', nameHe: 'מלקט', group: 'recreation' },
  { id: 'hiker', nameHe: 'מטייל', group: 'recreation' },
  { id: 'horseback-rider', nameHe: 'רוכב סוסים', group: 'recreation' },
  { id: 'hunter', nameHe: 'צייד', group: 'recreation' },
  { id: 'mental-illness', nameHe: 'מחלה נפשית', group: 'condition' },
  { id: 'intellectual-disability', nameHe: 'מוגבלות שכלית־התפתחותית', group: 'condition' },
  { id: 'mountain-biker', nameHe: 'רוכב אופני הרים', group: 'recreation' },
  { id: 'other', nameHe: 'אחר', group: 'other' },
  { id: 'runner', nameHe: 'רץ', group: 'recreation' },
  { id: 'skier-alpine', nameHe: 'גולש סקי אלפיני', group: 'recreation' },
  { id: 'skier-nordic', nameHe: 'גולש סקי נורדי', group: 'recreation' },
  { id: 'snowboarder', nameHe: 'גולש שלג', group: 'recreation' },
  { id: 'snowmobiler', nameHe: 'רוכב אופנוע שלג', group: 'vehicle' },
  { id: 'snowshoer', nameHe: 'הולך בנעלי שלג', group: 'recreation' },
  { id: 'substance-abuse', nameHe: 'שימוש בסמים', group: 'condition' },
  { id: 'urban-entrapment', nameHe: 'לכוד במבנה שקרס', group: 'other' },
  { id: 'vehicle', nameHe: 'נסיעה ברכב', group: 'vehicle' },
  { id: 'water-related', nameHe: 'פעילות במים או לידם', group: 'recreation' },
  { id: 'worker', nameHe: 'עובד בשטח', group: 'work' },
];
