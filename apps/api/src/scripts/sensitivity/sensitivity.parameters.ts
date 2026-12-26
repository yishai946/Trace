import type { Stage } from './sensitivity.engine';
import type { SweepGroup, Tuning } from './sensitivity.tuning';

/** One value that is ours: where it lives, what it is now, and how a run changes it. */
export interface TunedParameter {
  id: string;
  /** What it is, in Hebrew, for the report. */
  label: string;
  /** Where the code keeps it. */
  source: string;
  /** The first stage of the map in which it acts, so it is measured there and not diluted by later ones. */
  stage: Stage;
  /** The value now. */
  read: (tuning: Tuning) => number;
  /** The tuning with this value changed. */
  write: (tuning: Tuning, value: number) => Tuning;
  /** The values it can take at all, so a change never leaves them. */
  range?: { min?: number; max?: number };
  unit: string;
}

type TerrainKey = keyof Tuning['terrain'];

const terrain = (key: TerrainKey, label: string, unit: string, range?: TunedParameter['range']): TunedParameter => ({
  id: key,
  label,
  source: `TERRAIN_PARAMETERS.${key}`,
  stage: 'base',
  read: (tuning) => tuning.terrain[key],
  write: (tuning, value) => ({ ...tuning, terrain: { ...tuning.terrain, [key]: value } }),
  range,
  unit,
});

const sweep = (group: SweepGroup, label: string): TunedParameter => ({
  id: `sweep.${group}`,
  label,
  source: 'SWEEP_WIDTH_DEFAULTS',
  stage: 'search',
  read: (tuning) => tuning.sweep[group],
  write: (tuning, value) => ({ ...tuning, sweep: { ...tuning.sweep, [group]: value } }),
  unit: 'מ׳',
});

const clue = (source: 'self' | 'witness', field: 'mass' | 'spreadMeters', label: string): TunedParameter => ({
  id: `clue.${source}.${field}`,
  label,
  source: 'CLUE_STRENGTHS',
  stage: 'clues',
  read: (tuning) => tuning.clues[source][field],
  write: (tuning, value) => ({
    ...tuning,
    clues: { ...tuning.clues, [source]: { ...tuning.clues[source], [field]: value } },
  }),
  range: field === 'mass' ? { max: 1 } : undefined,
  unit: field === 'mass' ? 'חלק מההסתברות' : 'מ׳',
});

/** Every value of the probability map that is our own estimate or not checked against the book. Experience is not one: it is out. */
export const PARAMETERS: readonly TunedParameter[] = [
  terrain('nearMeters', 'מרחק מאלמנט מופה שמגדיר את סוג התא', 'מ׳'),
  terrain('halfWeightCases', 'מספר המקרים שבו טבלת הספר נחשבת בחצי (ריכוך לפי n)', 'מקרים'),
  terrain('maxMultiplier', 'תקרת המכפיל של שטח (והמכפיל ההפוך כרצפה)', 'פי', { min: 1 }),
  terrain('drawnToWaterShare', 'חלק המקרים ליד מים שבו קטגוריה נמשכת למים', 'חלק', { max: 1 }),
  terrain('waterMarginWeight', 'משקל תא במים לקטגוריה הנמשכת למים', 'משקל', { max: 1 }),
  terrain('gentleSlopeDeg', 'שיפוע שעד אליו הקרקע לא מאטה', 'מעלות'),
  terrain('barrierSlopeDeg', 'שיפוע שממנו הקרקע חסומה', 'מעלות'),
  terrain('cliffDeg', 'שיפוע שמגדיר מצוק בתא', 'מעלות', { max: 90 }),
  terrain('cliffFactor', 'הקטנת משקל של תא עם מצוק', 'פי', { max: 1 }),
  {
    id: 'reachMargin',
    label: 'הרחבת המפה מעבר לרדיוס 95% של הספר',
    source: 'MAP_REACH_BEYOND_P95, ADAPTIVE_RANGE_MARGIN',
    stage: 'base',
    read: (tuning) => tuning.reachMargin,
    write: (tuning, value) => ({ ...tuning, reachMargin: value }),
    unit: 'חלק מהרדיוס',
  },
  {
    id: 'minPower',
    label: 'חזקת העקומה מתחת לאחוזון 25',
    source: 'DISTANCE_MIN_POWER',
    stage: 'base',
    read: (tuning) => tuning.minPower,
    write: (tuning, value) => ({ ...tuning, minPower: value }),
    unit: 'חזקה',
  },
  clue('self', 'mass', 'מסת רמז של מי שראה את האדם בעצמו'),
  clue('witness', 'mass', 'מסת רמז של עד ראייה'),
  clue('self', 'spreadMeters', 'פיזור רמז של מי שראה בעצמו'),
  clue('witness', 'spreadMeters', 'פיזור רמז של עד ראייה'),
  {
    id: 'maxCluesMass',
    label: 'תקרת המסה של כל הרמזים יחד',
    source: 'MAX_CLUES_MASS',
    stage: 'clues',
    read: (tuning) => tuning.maxCluesMass,
    write: (tuning, value) => ({ ...tuning, maxCluesMass: value }),
    range: { max: 1 },
    unit: 'חלק מההסתברות',
  },
  sweep('forest', 'רוחב סריקה ביער (ניסוי מפורסם, לא נבדק מול המאמר)'),
  sweep('open', 'רוחב סריקה בשטח פתוח ומדבר (הערכה שלנו)'),
  sweep('dense', 'רוחב סריקה בסבך וביצה (הערכה שלנו)'),
  sweep('built', 'רוחב סריקה בשטח בנוי (הערכה שלנו)'),
  {
    id: 'stripWidthMeters',
    label: 'רוחב הרצועה שמסלול מכסה (מקרב אורך מסלול)',
    source: 'COVERAGE_STRIP_WIDTH_METERS',
    stage: 'search',
    read: (tuning) => tuning.stripWidthMeters,
    write: (tuning, value) => ({ ...tuning, stripWidthMeters: value }),
    unit: 'מ׳',
  },
];

/** The value of a parameter after a relative change, held inside the values it can take. */
export function changedValue(parameter: TunedParameter, baseline: number, factor: number): number {
  const wanted = baseline * factor;
  const { min = -Infinity, max = Infinity } = parameter.range ?? {};
  return Math.min(max, Math.max(min, wanted));
}
