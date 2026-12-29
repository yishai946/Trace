import { OFFLINE_AFTER_MS } from '@trace/domain';
import type { OwnParticipation } from '@trace/schemas';

export interface LocationStatus {
  /** `ok`: the commander gets the location; `off`: it is not tracked now; `warn`: it should reach them and does not. */
  tone: 'ok' | 'off' | 'warn';
  title: string;
  detail: string;
}

interface LocationStatusInput {
  /** Background GPS runs: the searcher is Searching. */
  tracking: boolean;
  taskStatus: OwnParticipation['taskStatus'];
  offline: boolean;
  gpsLost: boolean;
  /** Reports and sightings that wait on the phone. */
  waiting: number;
  /** When the newest location the server took in this search was recorded. */
  sentAt: number | null;
  now: number;
}

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;
const HOUR_MS = 60 * MINUTE_MS;

/** "לפני 8 שנ׳", "לפני דקה", "לפני 3 דק׳", "לפני שעה" or "לפני 2 שע׳". */
export function timeAgo(at: number, now: number): string {
  const passed = Math.max(0, now - at);
  if (passed < SECOND_MS) return 'עכשיו';
  if (passed < MINUTE_MS) return `לפני ${Math.floor(passed / SECOND_MS)} שנ׳`;
  if (passed < 2 * MINUTE_MS) return 'לפני דקה';
  if (passed < HOUR_MS) return `לפני ${Math.floor(passed / MINUTE_MS)} דק׳`;
  if (passed < 2 * HOUR_MS) return 'לפני שעה';
  return `לפני ${Math.floor(passed / HOUR_MS)} שע׳`;
}

function waitingText(waiting: number): string {
  return waiting === 1 ? 'דיווח אחד מחכה' : `${waiting} דיווחים מחכים`;
}

function notTracked(taskStatus: LocationStatusInput['taskStatus']): string {
  if (taskStatus === 'paused') return 'חוזר בחידוש החיפוש';
  return taskStatus === 'finished' ? 'החיפוש הסתיים' : 'מתחיל בחיפוש';
}

/** What the searcher is told about their location: whether it reaches the commander now, and since when (UC-S01). */
export function locationStatus(input: LocationStatusInput): LocationStatus {
  const { tracking, offline, gpsLost, sentAt, now } = input;
  if (offline) {
    const idle = tracking ? 'יישלח כשהחיבור יחזור' : 'מעקב המיקום כבוי';
    return {
      tone: 'warn',
      title: tracking || input.waiting > 0 ? 'לא מקוון, נשמר בטלפון' : 'לא מקוון',
      detail: input.waiting > 0 ? waitingText(input.waiting) : idle,
    };
  }
  if (!tracking) return { tone: 'off', title: 'מעקב המיקום כבוי', detail: notTracked(input.taskStatus) };
  if (gpsLost) return { tone: 'warn', title: 'המיקום לא נשלח', detail: 'אין אות GPS' };
  if (sentAt === null) return { tone: 'off', title: 'מתחיל לשלוח מיקום', detail: 'ממתין לאות GPS' };
  const detail = timeAgo(sentAt, now);
  // The same limit after which the commander sees the searcher as Offline.
  if (now - sentAt > OFFLINE_AFTER_MS) return { tone: 'warn', title: 'המיקום לא נשלח', detail: `לאחרונה ${detail}` };
  return { tone: 'ok', title: 'המיקום נשלח למנהל', detail };
}
