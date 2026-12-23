import { describe, expect, it } from 'vitest';
import { dateLabel, dateTimeLabel, timeLabel, timeLabelWithDate } from './timeLabel';

describe('timeLabel', () => {
  it('reads the time in Israel, winter and summer', () => {
    expect(timeLabel('2026-12-04T22:09:00Z')).toBe('00:09');
    expect(timeLabel('2026-07-04T19:09:00Z')).toBe('22:09');
  });
});

describe('timeLabelWithDate', () => {
  const now = new Date('2026-12-04T10:00:00Z');

  it('gives only the time for today in Israel', () => {
    expect(timeLabelWithDate('2026-12-04T09:00:00Z', now)).toBe('11:00');
  });

  it('adds the day for any other day', () => {
    expect(timeLabelWithDate('2026-12-02T20:09:00Z', now)).toBe('\u200E02/12/2026, 22:09');
    expect(timeLabelWithDate('2026-12-03T21:30:00Z', now)).toBe('\u200E03/12/2026, 23:30');
  });
});

describe('dateLabel', () => {
  it('writes day, month, year', () => {
    expect(dateLabel('2026-12-02T20:09:00Z')).toBe('02/12/2026');
  });

  it('uses the day in Israel, not in UTC', () => {
    expect(dateLabel('2026-12-02T22:30:00Z')).toBe('03/12/2026');
  });

  it('reads a YYYY-MM-DD value as it is', () => {
    expect(dateLabel('2026-10-03T11:20')).toBe('03/10/2026');
    expect(dateLabel('2026-10-03')).toBe('03/10/2026');
  });
});

describe('dateTimeLabel', () => {
  it('always has the day, and reads left to right', () => {
    expect(dateTimeLabel('2026-12-04T09:00:00Z')).toBe('\u200E04/12/2026, 11:00');
  });
});
