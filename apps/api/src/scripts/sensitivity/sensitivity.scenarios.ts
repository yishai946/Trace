import { COAST } from './sensitivity.scenario.coast';
import { CITY } from './sensitivity.scenario.city';
import { DESERT } from './sensitivity.scenario.desert';
import { MOUNTAIN } from './sensitivity.scenario.mountain';
import type { Scenario } from './sensitivity.landscape';

/** The coast with a fisherman: a category with few cases (16) that the book finds mostly at water, so the water rules act. */
const COAST_ANGLER: Scenario = {
  ...COAST,
  id: 'coast-angler',
  title: 'דייג בחוף (אשקלון)',
  description:
    'אותו חוף כמו בעיר החופית, אבל הנעדר הוא דייג: קטגוריה עם 16 מקרים בלבד שהספר מוצא ב־38% מהם ליד מים, כך שכללי המים פעילים.',
  categoryId: 'angler',
  terrainType: 'temperate-flat',
};

/** The hills with a camper: a category whose find table rests on 11 cases, so the softening by case count acts. */
const MOUNTAIN_CAMPER: Scenario = {
  ...MOUNTAIN,
  id: 'mountain-camper',
  title: 'מחנאי בהרים (הגליל)',
  description:
    'אותו שטח הררי כמו בתרחיש ההררי, אבל הנעדר הוא מחנאי: טבלת מקומות המציאה שלו נשענת על 11 מקרים בלבד, כך שריכוך לפי מספר המקרים פעיל.',
  categoryId: 'camper',
  terrainType: 'temperate-mountain',
};

/** The fixed scenarios: the same places and reports every run, so two runs differ only by a parameter. */
export const SCENARIOS: readonly Scenario[] = [COAST, MOUNTAIN, DESERT, CITY, COAST_ANGLER, MOUNTAIN_CAMPER];
