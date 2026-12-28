import { describe, expect, it } from 'vitest';
import {
  clockOf,
  israelDateTimeOf,
  israelDateTimeToIso,
  israelDayRange,
  isIsraelDateTimeInFuture,
  localDateTimeOf,
  padNumber,
} from './index';

describe('padNumber', () => {
  it('pads to two digits by default', () => {
    expect(padNumber(7)).toBe('07');
    expect(padNumber(42)).toBe('42');
  });

  it('pads to the given length', () => {
    expect(padNumber(5, 4)).toBe('0005');
  });
});

describe('clockOf', () => {
  it('gives HH:MM in local time', () => {
    expect(clockOf(new Date(2026, 0, 5, 4, 9))).toBe('04:09');
    expect(clockOf(new Date(2026, 11, 31, 23, 59))).toBe('23:59');
  });
});

describe('localDateTimeOf', () => {
  it('gives YYYY-MM-DDTHH:mm in local time', () => {
    expect(localDateTimeOf(new Date(2026, 0, 5, 4, 9))).toBe('2026-01-05T04:09');
  });

  it('pads the year to four digits', () => {
    const date = new Date(2026, 0, 1, 0, 0);
    date.setFullYear(99);
    expect(localDateTimeOf(date)).toBe('0099-01-01T00:00');
  });
});

describe('israelDateTimeOf', () => {
  it('gives the Israel wall clock whatever the device zone is', () => {
    expect(israelDateTimeOf(new Date('2026-12-04T22:00:00Z'))).toBe('2026-12-05T00:00');
    expect(israelDateTimeOf(new Date('2026-07-04T20:09:00Z'))).toBe('2026-07-04T23:09');
  });
});

describe('israelDateTimeToIso', () => {
  it('reads a wall clock as Israel time, winter and summer', () => {
    expect(israelDateTimeToIso('2026-12-05T00:00')).toBe('2026-12-04T22:00:00.000Z');
    expect(israelDateTimeToIso('2026-07-04T23:09')).toBe('2026-07-04T20:09:00.000Z');
  });

  it('round-trips with israelDateTimeOf', () => {
    const iso = '2026-03-27T00:30:00.000Z';
    expect(israelDateTimeToIso(israelDateTimeOf(new Date(iso)))).toBe(iso);
  });

  it('moves a time the spring change skips forward, and reads a repeated autumn time as the first', () => {
    expect(israelDateTimeToIso('2026-03-27T02:30')).toBe('2026-03-27T00:30:00.000Z');
    expect(israelDateTimeToIso('2026-10-25T01:30')).toBe('2026-10-24T22:30:00.000Z');
  });

  it('throws for an invalid value', () => {
    expect(() => israelDateTimeToIso('')).toThrow(RangeError);
    expect(() => israelDateTimeToIso('nope')).toThrow(RangeError);
  });
});

describe('isIsraelDateTimeInFuture', () => {
  const now = new Date('2026-12-23T15:50:00Z');

  it('is true only for a time later than now', () => {
    expect(isIsraelDateTimeInFuture('2026-12-23T23:59', now)).toBe(true);
    expect(isIsraelDateTimeInFuture('2026-12-23T17:52', now)).toBe(true);
    expect(isIsraelDateTimeInFuture('2026-12-23T17:50', now)).toBe(false);
    expect(isIsraelDateTimeInFuture('2026-12-22T23:59', now)).toBe(false);
  });

  it('is false for an empty or invalid value', () => {
    expect(isIsraelDateTimeInFuture('', now)).toBe(false);
    expect(isIsraelDateTimeInFuture('soon', now)).toBe(false);
  });
});

describe('israelDayRange', () => {
  it('bounds a winter day at midnight in Israel, two hours ahead of UTC', () => {
    expect(israelDayRange('2026-12-28', '2026-12-28')).toEqual({
      from: '2026-12-27T22:00:00.000Z',
      to: '2026-12-28T21:59:59.999Z',
    });
  });

  it('bounds a summer day three hours ahead of UTC, and crosses a year', () => {
    expect(israelDayRange('2026-07-01', '2026-12-31')).toEqual({
      from: '2026-06-30T21:00:00.000Z',
      to: '2026-12-31T21:59:59.999Z',
    });
  });

  it('covers the whole of a day on which the clocks change', () => {
    expect(israelDayRange('2026-03-27', '2026-03-27')).toEqual({
      from: '2026-03-26T22:00:00.000Z',
      to: '2026-03-27T20:59:59.999Z',
    });
    expect(israelDayRange('2026-10-25', '2026-10-25')).toEqual({
      from: '2026-10-24T21:00:00.000Z',
      to: '2026-10-25T21:59:59.999Z',
    });
  });

  it('sets no bound for a day that is empty or cannot be read', () => {
    expect(israelDayRange('', '')).toEqual({ from: undefined, to: undefined });
    expect(israelDayRange('20266-01-01', '9999-12-31')).toEqual({ from: undefined, to: undefined });
  });
});
