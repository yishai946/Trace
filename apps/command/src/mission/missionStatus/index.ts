import { israelDateTimeOf, type MissionStatus } from '@trace/domain';
import { timeLabel } from '../timeLabel';

/** How each mission status reads in the list (wireframe Cd02): a word and the state of its dot. */
export const MISSION_STATUS_LABELS: Record<MissionStatus, { label: string; tone: 'ok' | 'warn' | 'ended' }> = {
  active: { label: 'פעיל', tone: 'ok' },
  paused: { label: 'מושהה', tone: 'warn' },
  ended_located: { label: 'הסתיים, אותר', tone: 'ended' },
  ended_stopped: { label: 'הסתיים, הופסק', tone: 'ended' },
};

/** `YYYY-MM-DD` of a moment in Israel. */
const dayOf = (date: Date) => israelDateTimeOf(date).slice(0, 10);

/** `YYYY-MM-DD` of the day before the given `YYYY-MM-DD`. */
const dayBefore = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** When a mission was opened, as the list shows it, in Israel time: "היום 11:16", "אתמול 22:40", "01.10, 14:05" or "01.10.2025". */
export function formatOpened(iso: string, now: Date = new Date()): string {
  const date = new Date(iso);
  const [year, month, day] = dayOf(date).split('-');
  const clock = timeLabel(iso);
  if (dayOf(date) === dayOf(now)) return `היום ${clock}`;
  if (dayOf(date) === dayBefore(dayOf(now))) return `אתמול ${clock}`;
  if (year === dayOf(now).slice(0, 4)) return `${day}.${month}, ${clock}`;
  return `${day}.${month}.${year}`;
}
