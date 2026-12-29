import { describe, expect, it } from 'vitest';
import { unreadLabel } from '.';

describe('unreadLabel', () => {
  it('names one in the singular and more in the plural', () => {
    expect(unreadLabel(1)).toBe('אחת שלא נקראה');
    expect(unreadLabel(3)).toBe('3 שלא נקראו');
  });
});
