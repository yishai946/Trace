import { describe, expect, it } from 'vitest';
import { lpbDistanceTables, lpbRadius95Km } from './index';

describe('lpbRadius95Km', () => {
  it('is the widest 95% distance of the category, whichever ground it is', () => {
    const widest = Math.max(...lpbDistanceTables('hiker').flatMap((table) => (table.p95 === null ? [] : [table.p95])));
    expect(widest).toBeGreaterThan(0);
    expect(lpbRadius95Km('hiker')).toBe(widest);
  });

  it('is null for an unknown category and for one the book gives no distance for', () => {
    expect(lpbRadius95Km('not-a-category')).toBeNull();
    expect(lpbRadius95Km('')).toBeNull();
  });
});
