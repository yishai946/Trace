import { LPB_CATEGORY_INFO } from '../lpb/categories';
import { TRAVEL_DIRECTIONS, TRAVEL_DIRECTION_LABELS } from '../missionProfile';
import type { Question } from './types';

const idsOf = (group: string) => LPB_CATEGORY_INFO.filter((category) => category.group === group).map(({ id }) => id);

/**
 * The questions, in the order they are asked when nothing separates them better. The wording is ours (the service
 * writes no text); which categories an answer points to follows the book's subject categories (Koester, chapter 8).
 */
export const QUESTION_BANK: readonly Question[] = [
  {
    id: 'age',
    text: 'בן כמה הנעדר?',
    kind: 'choice',
    options: [
      { id: '1-3', label: '1–3', categories: ['child-1-3'] },
      { id: '4-6', label: '4–6', categories: ['child-4-6'] },
      { id: '7-9', label: '7–9', categories: ['child-7-9'] },
      { id: '10-12', label: '10–12', categories: ['child-10-12'] },
      { id: '13-15', label: '13–15', categories: ['youth-13-15'] },
      {
        id: 'adult',
        label: '16 ומעלה',
        categories: LPB_CATEGORY_INFO.filter((c) => c.group !== 'child').map((c) => c.id),
      },
    ],
  },
  {
    id: 'activity',
    text: 'מה הנעדר עשה או התכוון לעשות כשנעלם?',
    kind: 'choice',
    options: [
      { id: 'hike', label: 'טיול רגלי', categories: ['hiker', 'gatherer'] },
      { id: 'run', label: 'ריצה', categories: ['runner'] },
      { id: 'bike', label: 'רכיבה על אופניים', categories: ['mountain-biker'] },
      { id: 'climb', label: 'טיפוס', categories: ['climber', 'caver'] },
      { id: 'camp', label: 'קמפינג או לינה בשטח', categories: ['camper'] },
      { id: 'water', label: 'מים, דיג או שיט', categories: ['angler', 'water-related'] },
      { id: 'hunt', label: 'ציד', categories: ['hunter'] },
      { id: 'horse', label: 'רכיבה על סוסים', categories: ['horseback-rider'] },
      {
        id: 'snow',
        label: 'שלג או סקי',
        categories: ['skier-alpine', 'skier-nordic', 'snowboarder', 'snowshoer', 'snowmobiler'],
      },
      { id: 'vehicle', label: 'נסיעה ברכב או ברכב שטח', categories: ['vehicle', 'atv'] },
      { id: 'flight', label: 'טיסה', categories: ['aircraft'] },
      { id: 'work', label: 'עבודה בשטח', categories: ['worker'] },
      {
        id: 'none',
        label: 'שום דבר מיוחד: יצא מהבית או נעלם',
        categories: [...idsOf('condition'), 'abduction', 'urban-entrapment', 'other'],
      },
    ],
  },
  {
    id: 'condition',
    text: 'האם ידוע על מצב רפואי או נפשי?',
    kind: 'choice',
    options: [
      {
        id: 'none',
        label: 'לא ידוע',
        categories: [...idsOf('recreation'), ...idsOf('vehicle'), ...idsOf('work'), ...idsOf('child'), 'other'],
      },
      { id: 'dementia', label: 'דמנציה או אלצהיימר', categories: ['dementia'] },
      { id: 'autism', label: 'אוטיזם', categories: ['autistic'] },
      { id: 'intellectual', label: 'מוגבלות שכלית', categories: ['intellectual-disability'] },
      { id: 'mental', label: 'מחלת נפש', categories: ['mental-illness'] },
      { id: 'despondent', label: 'מצוקה נפשית או חשש לפגיעה עצמית', categories: ['despondent'] },
      { id: 'substance', label: 'שימוש בסמים או באלכוהול', categories: ['substance-abuse'] },
    ],
  },
  {
    id: 'circumstances',
    text: 'האם יש נסיבות חריגות?',
    kind: 'choice',
    options: [
      { id: 'none', label: 'לא ידוע על כאלה' },
      { id: 'abduction', label: 'חשד לחטיפה', categories: ['abduction'] },
      { id: 'collapse', label: 'חשש שנלכד במבנה שקרס', categories: ['urban-entrapment'] },
    ],
  },
  {
    id: 'mobility',
    text: 'עד כמה הנעדר מסוגל לנוע?',
    kind: 'choice',
    options: [
      { id: 'full', label: 'רגיל, בלי מגבלה', facts: { mobility: 'full' } },
      { id: 'limited', label: 'מוגבל: הולך לאט או צריך עזר', facts: { mobility: 'limited' } },
      { id: 'very-limited', label: 'מוגבל מאוד: כמעט לא נע לבד', facts: { mobility: 'very-limited' } },
    ],
  },
  {
    id: 'direction',
    text: 'האם ידוע לאיזה כיוון הלך?',
    kind: 'choice',
    options: [
      { id: 'unknown', label: 'לא ידוע' },
      ...TRAVEL_DIRECTIONS.map((direction) => ({
        id: direction,
        label: TRAVEL_DIRECTION_LABELS[direction],
        facts: { travelDirection: direction },
      })),
    ],
  },
  { id: 'destination', text: 'האם ידוע לאן התכוון להגיע? (אפשר לדלג)', kind: 'text', options: [] },
];
