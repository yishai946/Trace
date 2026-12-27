import { describe, expect, it } from 'vitest';
import { LPB_CATEGORIES } from '@trace/domain';
import { CATEGORY_OPTIONS } from './categoryOptions';

describe('CATEGORY_OPTIONS', () => {
  it('lists every category once, with a name of its own', () => {
    expect(CATEGORY_OPTIONS).toHaveLength(LPB_CATEGORIES.length);
    expect(new Set(CATEGORY_OPTIONS.map((option) => option.label)).size).toBe(LPB_CATEGORIES.length);
  });
  it('starts with the children in age order and ends with "other"', () => {
    expect(CATEGORY_OPTIONS.slice(0, 5).map((option) => option.id)).toEqual([
      'child-1-3',
      'child-4-6',
      'child-7-9',
      'child-10-12',
      'youth-13-15',
    ]);
    expect(CATEGORY_OPTIONS.at(-1)?.id).toBe('other');
  });
});
