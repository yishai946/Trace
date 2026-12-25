import { parseDate, parseTime, type CalendarDate, type Time } from '@internationalized/date';
import { useState } from 'react';

interface Parts {
  date: CalendarDate | null;
  time: Time | null;
}

/** Which parts show only some of their segments; those count as missing, whatever they held before. */
interface Partly {
  date: boolean;
  time: boolean;
}

const WHOLE: Partly = { date: false, time: false };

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

/**
 * `YYYY-MM-DDTHH:mm` when both parts are set. With one of them: empty, or, kept, `YYYY-MM-DDT` or `THH:mm`, and `T`
 * when neither is but one is partly filled.
 */
const join = (parts: Parts, partial: Partly, keepHalf: boolean) => {
  const date = partial.date ? null : parts.date;
  const time = partial.time ? null : parts.time;
  if (!keepHalf && !(date && time)) return '';
  if (!date && !time) return partial.date || partial.time ? 'T' : '';
  return `${date?.toString() ?? ''}T${time ? clock(time) : ''}`;
};

/**
 * The date and the time are two fields, so one can be filled before the other. Unless `keepHalf`, the value leaves only
 * when both are set; until then the half-filled field is kept here and a new `value` from outside replaces it.
 */
export function useDateTimeParts(value: string, onChange: (value: string) => void, keepHalf = false) {
  const [state, setState] = useState(() => ({ parts: split(value), partial: WHOLE, seen: value }));
  const { parts, partial, seen } = state;
  // Only a `value` that changed outside replaces what is shown: comparing on every render would fight PartialReport.
  if (value !== seen) {
    const held = !keepHalf && value === '' && (parts.date || parts.time);
    const outside = value !== join(parts, partial, keepHalf) && !held;
    setState(outside ? { parts: split(value), partial: WHOLE, seen: value } : { ...state, seen: value });
  }
  const update = (nextParts: Parts, nextPartial: Partly) => {
    setState({ parts: nextParts, partial: nextPartial, seen: value });
    const joined = join(nextParts, nextPartial, keepHalf);
    if (joined !== value) onChange(joined);
  };
  const setPartial = (part: keyof Partly, next: boolean) => {
    if (partial[part] !== next) update(parts, { ...partial, [part]: next });
  };
  return {
    date: parts.date,
    time: parts.time,
    /** Whether the time shows only some of its segments, so `time` still holds what was erased. */
    timePartial: partial.time,
    setDate: (date: CalendarDate | null) => update({ ...parts, date }, partial),
    setTime: (time: Time | null) => update({ ...parts, time }, partial),
    setDatePartial: (next: boolean) => setPartial('date', next),
    setTimePartial: (next: boolean) => setPartial('time', next),
  };
}
