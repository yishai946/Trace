import { describe, expect, it } from 'vitest';
import { formatSearchDuration } from './summary';

describe('formatSearchDuration', () => {
  it.each([
    [0, 'פחות מדקה'],
    [59, 'פחות מדקה'],
    [60, 'דקה אחת'],
    [2759, '45 דקות'],
    [3600, '1:00 שעות'],
    [93900, '26:05 שעות'],
  ])('says %i seconds as %s', (seconds, words) => {
    expect(formatSearchDuration(seconds)).toBe(words);
  });
});
