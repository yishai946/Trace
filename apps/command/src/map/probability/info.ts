import type { ProbabilityBasisResponse, ProbabilityResponse } from '@trace/schemas';

/** How likely a cell is to hold the missing person, by the smallest Containment that reaches it. */
export type PriorityTier = 'veryHigh' | 'high' | 'medium' | 'low';

export const TIER_NAMES: Record<PriorityTier, string> = {
  veryHigh: 'גבוהה מאוד',
  high: 'גבוהה',
  medium: 'בינונית',
  low: 'נמוכה',
};

/** The smallest Containment area that holds a cell of each priority, as the map's lines draw it. */
export const AREA_OF_TIER: Record<PriorityTier, string> = {
  veryHigh: 'בתוך אזור 50%',
  high: 'בתוך אזור 75%',
  medium: 'בתוך אזור 95%',
  low: 'מחוץ לאזור 95%',
};

export interface ProbabilityNotice {
  /** `warning` for what makes the map less reliable than it looks. */
  kind: 'info' | 'warning';
  text: string;
}

/** What the map's legend, notices and tooltip say about the probability map (UC-C23). */
export interface ProbabilityInfo {
  /** There is a map to draw. */
  hasMap: boolean;
  /** What is wrong or going on with the map, if anything. */
  notices: ProbabilityNotice[];
  /** The book's 95% radius, and how far the map goes, in meters. */
  radius95Meters: number | null;
  rangeRadiusMeters: number | null;
  /** The probability outside the map. */
  rowProbability: number | null;
  /** The smallest cell probability inside the 50, 75 and 95% Containment, for the tiers of the legend. */
  tierMinimums: { veryHigh: number | null; high: number | null; medium: number | null };
  /** How many cases the terrain weights are based on, when the map has them. */
  terrainCases: number | null;
  /** What the map was calculated from, for "what is this based on" (UC-C24). */
  basis: ProbabilityBasisResponse | null;
  /** When the map was calculated and when its probabilities last changed. */
  calculatedAt: string | null;
  updatedAt: string | null;
  /** The share of the cells' probability the searched coverage has taken off, all of it so far (0-1); null without a map. */
  searchedShare: number | null;
}

const NO_INFO: ProbabilityInfo = {
  hasMap: false,
  notices: [],
  radius95Meters: null,
  rangeRadiusMeters: null,
  rowProbability: null,
  tierMinimums: { veryHigh: null, high: null, medium: null },
  terrainCases: null,
  basis: null,
  calculatedAt: null,
  updatedAt: null,
  searchedShare: null,
};

const MISSING_TEXT = {
  lkp: 'אין מפת הסתברות: חסרה נקודה אחרונה ידועה. הגדר אותה כדי לחשב.',
  category: 'אין מפת הסתברות: חסר פרופיל הנעדר. הגדר את הקטגוריה כדי לחשב.',
  distance_table: 'אין מפת הסתברות: אין בספר טבלת מרחקים שלמה לקטגוריה הזאת.',
} as const;

/** The legend's line for a point in the transition zone (UC-C24, #884). */
const TRANSITION_NOTICE = 'הנקודה באזור מעבר בין אקלים ממוזג ליבש: המפה משלבת את שתי הטבלאות.';

const minimumAt = (response: ProbabilityResponse, level: number) =>
  response.map?.containment.find((line) => line.level === level)?.minProbability ?? null;

/** How much of the first probability the cells have lost to all the coverage searched. */
function searchedShareOf(map: NonNullable<ProbabilityResponse['map']>): number {
  const first = map.cells.reduce((sum, cell) => sum + cell.pInitial, 0);
  const now = map.cells.reduce((sum, cell) => sum + cell.p, 0);
  return first > 0 ? Math.min(1, Math.max(0, 1 - now / first)) : 0;
}

/** When the map was calculated and last changed, and how much of it the search has taken. */
function timingOf(map: ProbabilityResponse['map']) {
  return {
    calculatedAt: map?.createdAt ?? null,
    updatedAt: map?.updatedAt ?? null,
    searchedShare: map ? searchedShareOf(map) : null,
  };
}

/** The tier of a cell by its probability, against the minimums of the Containment lines. */
export function tierOf(p: number, minimums: ProbabilityInfo['tierMinimums']): PriorityTier {
  if (minimums.veryHigh !== null && p >= minimums.veryHigh) return 'veryHigh';
  if (minimums.high !== null && p >= minimums.high) return 'high';
  if (minimums.medium !== null && p >= minimums.medium) return 'medium';
  return 'low';
}

/** What to tell about the state of the map, as a notice each (decision 93 for the offline one). */
function noticesOf(
  response: ProbabilityResponse,
  online: boolean,
  basis: ProbabilityBasisResponse | undefined,
): ProbabilityNotice[] {
  const { map, status } = response;
  const notices: ProbabilityNotice[] = response.missing.map((missing) => ({
    kind: 'info',
    text: MISSING_TEXT[missing],
  }));
  if (status === 'pending') {
    notices.push({ kind: 'info', text: map ? 'מחשב מפה מעודכנת. מוצגת הגרסה הקודמת.' : 'מחשב את מפת ההסתברות…' });
  }
  if (status === 'not_updated') notices.push({ kind: 'warning', text: 'המפה לא עדכנית: החישוב האחרון נכשל.' });
  if (map?.terrain === 'missing') {
    notices.push({ kind: 'warning', text: 'המפה חושבה בלי נתוני תבליט וכיסוי קרקע, ולכן היא לפי המרחק בלבד.' });
  }
  if (basis?.basis.transition) notices.push({ kind: 'info', text: TRANSITION_NOTICE });
  if (map && !online) notices.push({ kind: 'warning', text: 'אין חיבור: מוצגת הגרסה האחרונה, לא Live.' });
  return notices;
}

/**
 * What to tell the commander about the probability map: why there is none, that it is being calculated or is not
 * up to date, that it was made without terrain data, and that Command is offline.
 */
export function probabilityInfoOf(
  response: ProbabilityResponse | undefined,
  basis: ProbabilityBasisResponse | undefined,
  online: boolean,
): ProbabilityInfo {
  if (!response) return NO_INFO;
  const { map } = response;
  // A basis of another version than the map shown is not what this map was made from.
  const matching = map && basis?.version === map.version ? basis : undefined;
  return {
    hasMap: !!map,
    notices: noticesOf(response, online, matching),
    radius95Meters: map?.radius95Meters ?? null,
    rangeRadiusMeters: map?.rangeRadiusMeters ?? null,
    rowProbability: map?.rowProbability ?? null,
    tierMinimums: {
      veryHigh: minimumAt(response, 0.5),
      high: minimumAt(response, 0.75),
      medium: minimumAt(response, 0.95),
    },
    terrainCases: matching?.basis.terrain.cases ?? null,
    basis: matching ?? null,
    ...timingOf(map),
  };
}
