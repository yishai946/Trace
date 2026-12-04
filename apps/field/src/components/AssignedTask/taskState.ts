import { isolate } from '../../i18n/rtl';
import type { BadgeTone } from '../Badge';

export interface TaskState {
  title: string;
  badge: string;
  tone: BadgeTone;
}

/** The heading and badge of the assigned task by its status: Ready, Searching, Paused or Finished (Fm05, Fm06, Fm07). */
export function taskState(taskStatus: string | null, polygonName: string | undefined): TaskState {
  const suffix = polygonName ? `, ${isolate(polygonName)}` : '';
  if (taskStatus === 'paused') return { title: `מושהה${suffix}`, badge: 'מושהה', tone: 'warn' };
  if (taskStatus === 'finished') return { title: `החיפוש הסתיים${suffix}`, badge: 'הסתיים', tone: 'neutral' };
  if (taskStatus === 'searching') return { title: `בחיפוש${suffix}`, badge: 'בחיפוש', tone: 'ok' };
  return {
    title: `שיבוץ ${polygonName ? `לפוליגון ${isolate(polygonName)}` : 'לפוליגון'}`,
    badge: 'שיבוץ',
    tone: 'accent',
  };
}
