import { israelDateTimeOf, ISRAEL_TIME_ZONE } from '@trace/domain';

/** `13:05`: the time of day in Israel, so a time reads the same on every commander's screen. */
export const timeLabel = (iso: string) =>
  new Intl.DateTimeFormat('he-IL', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: ISRAEL_TIME_ZONE,
  }).format(new Date(iso));

/** `DD/MM/YYYY` for a moment in Israel (and for a `YYYY-MM-DD…` value): the one way Command writes a date. */
export function dateLabel(value: string | Date): string {
  const day = (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/.test(value) ? value : israelDateTimeOf(new Date(value)))
    .slice(0, 10);
  const [year, month, date] = day.split('-');
  return `${date}/${month}/${year}`;
}

/** `13:05` for a moment today in Israel, `03/12/2026, 13:05` for any other day, so a time without its day is never unclear. */
export function timeLabelWithDate(iso: string, now: Date = new Date()): string {
  const day = israelDateTimeOf(new Date(iso)).slice(0, 10);
  if (day === israelDateTimeOf(now).slice(0, 10)) return timeLabel(iso);
  return `${dateLabel(day)}, ${timeLabel(iso)}`;
}
