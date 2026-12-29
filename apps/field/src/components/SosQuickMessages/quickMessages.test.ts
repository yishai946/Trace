import { describe, expect, it } from 'vitest';
import { addQuickMessage } from './quickMessages';

describe('addQuickMessage', () => {
  it.each([
    ['', 'נפלתי'],
    ['  ', 'נפלתי'],
    ['נפצעתי ', 'נפלתי'],
    ['נפלתי', ''],
    ['ליד הנחל.', 'ליד הנחל, נפלתי'],
    ['ליד הנחל, ', 'ליד הנחל, נפלתי'],
    ['לא נפלתי', 'לא נפלתי, נפלתי'],
    ['ליד הנחל, נפלתי', 'ליד הנחל, נפלתי'],
  ])('turns "%s" into "%s"', (current, next) => {
    expect(addQuickMessage(current, 'נפלתי', 500)).toBe(next);
  });
});
