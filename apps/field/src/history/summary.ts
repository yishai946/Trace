import { isolate } from '../i18n/rtl';
import { isMissionEnded, STOP_REASON_LABELS } from '@trace/domain';
import type { Mission } from '@trace/schemas';

/** `14.09.2026`: the day a mission ended, as the history list shows it (wireframe Fm15). */
export function formatDay(iso: string): string {
  return new Date(iso).toLocaleDateString('he-IL', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/**
 * How the mission ended and when, by the located or stopped record the server keeps, or that the searcher left it
 * while it goes on.
 */
export function endedOutcome(mission: Mission): { short: string; result: string; endedAt: string | null } {
  if (mission.located) return { short: 'הנעדר אותר', result: 'הנעדר אותר', endedAt: mission.located.endedAt };
  if (mission.stopped) {
    const reason = STOP_REASON_LABELS[mission.stopped.reason];
    return { short: 'החיפוש הופסק', result: `החיפוש הופסק: ${isolate(reason)}`, endedAt: mission.stopped.endedAt };
  }
  if (isMissionEnded(mission.status)) return { short: 'המסע הסתיים', result: 'המסע הסתיים', endedAt: null };
  // Left, or removed, while the mission goes on (UC-F15).
  const state = mission.status === 'paused' ? 'המסע מושהה' : 'המסע עדיין פעיל';
  return { short: `יצאתי, ${state}`, result: `יצאתי מהמסע. ${state}`, endedAt: null };
}

/** The line under an ended mission in the list, e.g. `הנעדר אותר, 14.09.2026`. */
export function endedDetail(mission: Mission): string {
  const { short, endedAt } = endedOutcome(mission);
  return endedAt ? `${short}, ${formatDay(endedAt)}` : short;
}

/** How long the searcher took part, in whole minutes: "45 דקות", or "2:05 שעות" from an hour on. */
export function formatSearchDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  if (minutes < 1) return 'פחות מדקה';
  if (minutes === 1) return 'דקה אחת';
  if (minutes < 60) return `${minutes} דקות`;
  return `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, '0')} שעות`;
}
