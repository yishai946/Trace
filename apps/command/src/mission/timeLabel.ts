import { israelDateTimeOf, ISRAEL_TIME_ZONE } from '@trace/domain';

/** `13:05`: the time of day in Israel, so a time reads the same on every commander's screen. */
export const timeLabel = (iso: string) =>
  new Intl.DateTimeFormat('he-IL', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: ISRAEL_TIME_ZONE,
  }).format(new Date(iso));

/** `13:05` for a moment today in Israel, `03.12, 13:05` for any other day, so a time without its day is never unclear. */
export function timeLabelWithDate(iso: string, now: Date = new Date()): string {
  const [, month, day] = israelDateTimeOf(new Date(iso)).slice(0, 10).split('-');
  if (israelDateTimeOf(new Date(iso)).slice(0, 10) === israelDateTimeOf(now).slice(0, 10)) return timeLabel(iso);
  return `${day}.${month}, ${timeLabel(iso)}`;
}
