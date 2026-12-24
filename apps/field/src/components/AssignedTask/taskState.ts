import { isolate } from '../../i18n/rtl';
import type { BadgeTone } from '../Badge';

/** The stages the searcher moves through, in order; `phase` is the index of the one they are on. */
export const TASK_PHASES = ['שיבוץ', 'הכנה', 'חיפוש', 'סיום'];

export interface TaskState {
  title: string;
  tone: BadgeTone;
  /** Index into `TASK_PHASES`. */
  phase: number;
  /** What is happening now and what comes next; null where the screen says it in its own words (finished, mission paused). */
  now: string | null;
  next: string | null;
}

/** The commander paused the mission: the search is stopped whatever the personal status says (UC-C15). */
export function missionStops(taskStatus: string | null, missionPaused: boolean): boolean {
  return missionPaused && taskStatus !== 'finished';
}

/** The heading and stage of the assigned task by its status: Ready, Searching, Paused or Finished (Fm05, Fm06, Fm07). */
export function taskState(
  taskStatus: string | null,
  polygonName: string | undefined,
  { offline = false, gpsLost = false }: { offline?: boolean; gpsLost?: boolean } = {},
): TaskState {
  const suffix = polygonName ? `, ${isolate(polygonName)}` : '';
  if (taskStatus === 'paused') {
    return {
      title: `מושהה${suffix}`,
      tone: 'warn',
      phase: 2,
      now: 'החיפוש מושהה. מעקב המיקום כבוי עד לחידוש החיפוש.',
      next: 'אפשר לחזור לחפש, או לסיים אם האזור נסרק.',
    };
  }
  if (taskStatus === 'finished') {
    return { title: `החיפוש הסתיים${suffix}`, tone: 'neutral', phase: 3, now: null, next: null };
  }
  if (taskStatus === 'searching') {
    return {
      title: `בחיפוש${suffix}`,
      tone: 'ok',
      phase: 2,
      now: gpsLost
        ? 'ה-GPS לא זמין, ולכן המסלול לא נרשם. יש להפעיל את שירותי המיקום בטלפון.'
        : offline
          ? 'אין חיבור. המסלול נרשם בטלפון ויישלח כשהחיבור יחזור; המנהל רואה את המיקום האחרון שהגיע אליו.'
          : 'המסלול שלך נרשם והמנהל רואה אותך על המפה.',
      next: 'מצאתם משהו? אפשר לדווח. צריך הפסקה? אפשר להשהות.',
    };
  }
  return {
    title: `שיבוץ ${polygonName ? `לפוליגון ${isolate(polygonName)}` : 'לפוליגון'}`,
    tone: 'accent',
    phase: 1,
    now: 'הוקצה לכם פוליגון. הדרך אליו עוד לא נספרת כחיפוש.',
    next: 'כשהגעתם לאזור והכול מוכן, אפשר ללחוץ על "התחל חיפוש".',
  };
}

/** Whether "התחל חיפוש" is what the searcher presses next: assigned, not started yet, and the mission not paused. */
export function awaitsStart(taskStatus: string | null, missionPaused: boolean): boolean {
  if (taskStatus === 'searching' || taskStatus === 'paused' || taskStatus === 'finished') return false;
  return !missionStops(taskStatus, missionPaused);
}
