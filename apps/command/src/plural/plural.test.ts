import { describe, expect, it } from 'vitest';
import { countOf } from '.';

describe('countOf', () => {
  it('uses the singular for one, with no number', () => {
    expect(countOf(1, 'אזור אחד', 'אזורים')).toBe('אזור אחד');
  });

  it('puts the number before the plural', () => {
    expect(countOf(3, 'אזור אחד', 'אזורים')).toBe('3 אזורים');
    expect(countOf(0, 'אזור אחד', 'אזורים')).toBe('0 אזורים');
  });

  it('uses the wording for none when given', () => {
    expect(countOf(0, 'אזור אחד', 'אזורים', 'אין אזורים')).toBe('אין אזורים');
  });
});
