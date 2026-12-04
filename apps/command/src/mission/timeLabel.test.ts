import { describe, expect, it } from 'vitest';
import { timeLabel, timeLabelWithDate } from './timeLabel';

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
    expect(timeLabelWithDate('2026-12-02T20:09:00Z', now)).toBe('02.12, 22:09');
    expect(timeLabelWithDate('2026-12-03T21:30:00Z', now)).toBe('03.12, 23:30');
  });
});
