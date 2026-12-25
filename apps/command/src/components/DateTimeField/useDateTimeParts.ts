import { parseDate, parseTime, type CalendarDate, type Time } from '@internationalized/date';
import { useState } from 'react';

interface Parts {
  date: CalendarDate | null;
  time: Time | null;
}

const EMPTY: Parts = { date: null, time: null };

const split = (value: string): Parts => {
  const [date = '', time = ''] = value.split('T');
  try {
    return { date: date ? parseDate(date) : null, time: time ? parseTime(time) : null };
  } catch {
    return EMPTY;
  }
};

const pad = (n: number) => String(n).padStart(2, '0');

const clock = (time: Time) => `${pad(time.hour)}:${pad(time.minute)}`;

/** `YYYY-MM-DDTHH:mm` when both parts are set. With one of them: empty, or, kept, `YYYY-MM-DDT` or `THH:mm`. */
const join = ({ date, time }: Parts, keepHalf: boolean) => {
  if (!keepHalf && !(date && time)) return '';
  if (!date && !time) return '';
  return `${date?.toString() ?? ''}T${time ? clock(time) : ''}`;
};

/**
 * The date and the time are two fields, so one can be filled before the other. Unless `keepHalf`, the value leaves only
 * when both are set; until then the half-filled field is kept here and a new `value` from outside replaces it.
 */
export function useDateTimeParts(value: string, onChange: (value: string) => void, keepHalf = false) {
  const [parts, setParts] = useState<Parts>(() => split(value));
  const held = !keepHalf && value === '' && (parts.date || parts.time);
  if (value !== join(parts, keepHalf) && !held) setParts(split(value));
  const update = (next: Parts) => {
    setParts(next);
    const joined = join(next, keepHalf);
    if (joined !== value) onChange(joined);
  };
  return {
    date: parts.date,
    time: parts.time,
    setDate: (date: CalendarDate | null) => update({ ...parts, date }),
    setTime: (time: Time | null) => update({ ...parts, time }),
  };
}
