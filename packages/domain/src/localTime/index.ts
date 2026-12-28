/** A number with leading zeros, `7` as `07`. */
export const padNumber = (value: number, length = 2): string => String(value).padStart(length, '0');

/** `HH:MM` of a date, in the device's time zone. */
export const clockOf = (date: Date): string => `${padNumber(date.getHours())}:${padNumber(date.getMinutes())}`;

/** A date as a `datetime-local` value in the device's time zone: `YYYY-MM-DDTHH:mm`. */
export function localDateTimeOf(date: Date): string {
  const day = `${padNumber(date.getFullYear(), 4)}-${padNumber(date.getMonth() + 1)}-${padNumber(date.getDate())}`;
  return `${day}T${clockOf(date)}`;
}

/** The time zone Command shows and takes every time in, so a time reads the same on every commander's screen. */
export const ISRAEL_TIME_ZONE = 'Asia/Jerusalem';

const israelParts = new Intl.DateTimeFormat('en-CA', {
  timeZone: ISRAEL_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/** A moment as a `YYYY-MM-DDTHH:mm` wall clock in Israel, whatever the device's time zone is. */
export function israelDateTimeOf(date: Date): string {
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    israelParts.formatToParts(date).find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
}

/** A `YYYY-MM-DDTHH:mm` wall clock in Israel as an ISO instant. Throws a RangeError when it is not a date and time. A time that happens twice when the clocks go back reads as the first; one the clocks skip moves forward an hour. */
export function israelDateTimeToIso(value: string): string {
  const asUtc = Date.parse(`${value}:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) || Number.isNaN(asUtc)) {
    throw new RangeError(`Not a date and time in Israel: ${value}`);
  }
  // Israel is 2 or 3 hours ahead of UTC; the guess that reads back as the same wall clock is the instant.
  for (const hours of [3, 2]) {
    const guess = new Date(asUtc - hours * 3_600_000);
    if (israelDateTimeOf(guess) === value) return guess.toISOString();
  }
  // A wall clock the spring change skips (02:30 on that night) moves forward an hour, like `Date` does.
  return new Date(asUtc - 2 * 3_600_000).toISOString();
}

/** How far ahead of the clock a typed time may be before it counts as the future (the server allows the same skew). */
const FUTURE_SKEW_MS = 60_000;

/** True when a `YYYY-MM-DDTHH:mm` wall clock in Israel is later than `now` plus a minute. An empty or invalid value is not. */
export function isIsraelDateTimeInFuture(value: string, now = new Date()): boolean {
  if (!value) return false;
  try {
    return Date.parse(israelDateTimeToIso(value)) > now.getTime() + FUTURE_SKEW_MS;
  } catch {
    return false;
  }
}

/** The `YYYY-MM-DD` that is `days` after the given one (before it when negative), by the calendar alone. */
export const shiftDay = (day: string, days: number): string =>
  new Date(Date.parse(`${day}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Midnight in Israel at the start of a `YYYY-MM-DD` day, as a time in milliseconds; undefined when it is not a day. */
function israelMidnight(day: () => string): number | undefined {
  try {
    const value = day();
    // A year is typed digit by digit (0002, 0020…); no mission was opened before the year 1000.
    if (value.startsWith('0')) return undefined;
    return Date.parse(israelDateTimeToIso(`${value}T00:00`));
  } catch {
    return undefined;
  }
}

/** The instants that bound the days `from` to `to` (both `YYYY-MM-DD`) on Israel's calendar, both included. An empty or unreadable day sets no bound. */
export function israelDayRange(from: string, to: string): { from?: string; to?: string } {
  const start = israelMidnight(() => from);
  const end = israelMidnight(() => shiftDay(to, 1));
  return {
    from: start === undefined ? undefined : new Date(start).toISOString(),
    to: end === undefined ? undefined : new Date(end - 1).toISOString(),
  };
}
