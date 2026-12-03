import { parseDateTime, toCalendarDate, toTime, type CalendarDate, type Time } from '@internationalized/date';
import { useState } from 'react';

interface Parts {
  date: CalendarDate | null;
  time: Time | null;
}

const EMPTY: Parts = { date: null, time: null };

const split = (value: string): Parts => {
  try {
    if (!value) return EMPTY;
    const parsed = parseDateTime(value);
    return { date: toCalendarDate(parsed), time: toTime(parsed) };
  } catch {
    return EMPTY;
  }
};

const pad = (n: number) => String(n).padStart(2, '0');

/** `YYYY-MM-DDTHH:mm` when both parts are set, otherwise empty. */
const join = ({ date, time }: Parts) =>
  date && time ? `${date.toString()}T${pad(time.hour)}:${pad(time.minute)}` : '';

/**
 * The date and the time are two fields, so one can be filled before the other. The value leaves only when both are
 * set; until then the half-filled field is kept here and a new `value` from outside replaces it.
 */
export function useDateTimeParts(value: string, onChange: (value: string) => void) {
  const [parts, setParts] = useState<Parts>(() => split(value));
  if (value !== join(parts) && !(value === '' && (parts.date || parts.time))) {
    setParts(split(value));
  }
  const update = (next: Parts) => {
    setParts(next);
    const joined = join(next);
    if (joined !== value) onChange(joined);
  };
  return {
    date: parts.date,
    time: parts.time,
    setDate: (date: CalendarDate | null) => update({ ...parts, date }),
    setTime: (time: Time | null) => update({ ...parts, time }),
  };
}
