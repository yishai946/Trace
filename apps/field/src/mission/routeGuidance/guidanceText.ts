import type { RouteGuidance, Turn } from '@trace/geo';
import { ltr } from '../../i18n/rtl';

const COMPASS = ['צפונה', 'צפון־מזרחה', 'מזרחה', 'דרום־מזרחה', 'דרומה', 'דרום־מערבה', 'מערבה', 'צפון־מערבה'];

/** A compass bearing in words, eight ways: "מזרחה". */
export function compassWord(bearingDegrees: number): string {
  return COMPASS[Math.round(bearingDegrees / 45) % 8] ?? 'צפונה';
}

const TURN_WORD: Record<Exclude<Turn, 'straight'>, string> = { left: 'שמאלה', right: 'ימינה', back: 'אחורה' };

/** The icon a guidance shows: an arrow for the way, a warning away from the route, a check at the end. */
export type GuidanceIcon = 'straight' | 'left' | 'right' | 'back' | 'warning' | 'done' | 'break';

export interface GuidanceText {
  title: string;
  subtitle: string;
  icon: GuidanceIcon;
}

/** Distances in steps a position can back up: 5 m up to 100 m, then 10 m, so the number does not jitter. */
export function roundDistance(value: number): number {
  if (value <= 0) return 0;
  if (value < 100) return Math.max(5, Math.round(value / 5) * 5);
  return Math.round(value / 10) * 10;
}

/** A distance as it is said on the card: "40 מ׳", or "1.9 ק״מ" from a kilometer on. */
const distanceText = (value: number) =>
  value >= 1000 ? `${ltr((value / 1000).toFixed(1))} ק״מ` : `${ltr(roundDistance(value))} מ׳`;
const turnPhrase = (turn: Turn) => (turn === 'straight' ? '' : `, ואז פנו ${TURN_WORD[turn]}`);

/**
 * What the guidance card says (#1032), in the plural the app uses to address a searcher. Away from the route and at a
 * break it gives a distance and a compass bearing, never "walk straight to it": the way may cross water or a cliff.
 */
export function guidanceText(guidance: RouteGuidance): GuidanceText {
  const { state, turn, distanceMeters: distance, bearingDegrees } = guidance;
  const way = bearingDegrees === null ? '' : compassWord(bearingDegrees);
  if (state === 'done') return { title: 'סיימתם את המסלול', subtitle: 'עברתם את כל הפסים שלכם.', icon: 'done' };
  if (state === 'off') {
    return {
      title: `אתם ${distanceText(distance)} מהמסלול`,
      subtitle: `הנקודה הקרובה במסלול: ${way}. בדקו שהדרך אליה פנויה.`,
      icon: 'warning',
    };
  }
  if (state === 'break') {
    return {
      title: 'סוף הקטע',
      subtitle: `החלק הבא במסלול ${distanceText(distance)} ${way}. עקפו מכשול בעצמכם, בין הקטעים אין מסלול.`,
      icon: 'break',
    };
  }
  if (state === 'turn' && turn !== 'straight') {
    return { title: `בעוד ${distanceText(distance)} פנו ${TURN_WORD[turn]}`, subtitle: 'לפס הבא.', icon: turn };
  }
  return {
    title: `המשיכו ישר ${distanceText(distance)}`,
    subtitle: `לסוף הפס${turnPhrase(turn)}`,
    icon: 'straight',
  };
}

/** What is left of the route, beside its meter: "נשארו 1.9 ק״מ". */
export function remainingText(remainingMeters: number): string {
  if (remainingMeters <= 0) return 'הושלם';
  return `נשארו ${distanceText(remainingMeters)}`;
}

/** How far and which way the polygon is, for a searcher who left it: a straight line, so never "walk straight to it". */
export function wayBackText(way: { distanceMeters: number; bearingDegrees: number } | null): string {
  if (!way) return 'חזור לתוך האזור או פנה למנהל.';
  return `הגבול ${distanceText(way.distanceMeters)} ${compassWord(way.bearingDegrees)}. חזור אליו או פנה למנהל.`;
}

/** Said while there is no precise position: nothing is guided until the phone has one. */
export const NO_POSITION: GuidanceText = {
  title: 'אין מיקום מדויק',
  subtitle: 'ההכוונה תחזור כשהטלפון ימצא מיקום.',
  icon: 'warning',
};
