import { describe, expect, it } from 'vitest';
import { timeAgo } from '.';

const now = 1_000_000_000;

describe('timeAgo', () => {
  it.each([
    [0, 'עכשיו'],
    [-5_000, 'עכשיו'],
    [59_999, 'לפני 59 שנ׳'],
    [60_000, 'לפני דקה'],
    [180_000, 'לפני 3 דק׳'],
    [3_600_000, 'לפני שעה'],
    [7_200_000, 'לפני 2 שע׳'],
    [86_400_000, 'לפני יום'],
    [4 * 86_400_000, 'לפני 4 ימים'],
  ])('%d ms ago', (passed, text) => {
    expect(timeAgo(now - passed, now)).toBe(text);
  });
});
