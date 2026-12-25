import type { TimelineEvent } from '@trace/schemas';
import { dateTimeLabel } from '../timeLabel';

// The time zone of the rest of Command (`timeLabel`): a time reads the same on every commander's screen.
const TIME_ZONE = 'Asia/Jerusalem';
const time = new Intl.DateTimeFormat('he-IL', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: TIME_ZONE,
});
const dayKey = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE });

/** "16:58", or "03/10/2026, 16:58" when the Timeline spans more than one day. */
export function formatEventTime(iso: string, withDate: boolean): string {
  const date = new Date(iso);
  return withDate ? dateTimeLabel(iso) : time.format(date);
}

/** Whether the given moments fall on more than one day in Israel. */
export function spansDaysOf(isoTimes: string[]): boolean {
  return new Set(isoTimes.map((iso) => dayKey.format(new Date(iso)))).size > 1;
}

/** Whether the first and last events fall on different days in Israel. Events are in either order. */
export function spansDays(events: TimelineEvent[]): boolean {
  const first = events[0];
  const last = events.at(-1);
  return !!first && !!last && dayKey.format(new Date(first.occurredAt)) !== dayKey.format(new Date(last.occurredAt));
}
