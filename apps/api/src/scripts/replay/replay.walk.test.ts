import { describe, expect, it } from 'vitest';
import { newEffort, type SearchCell } from './replay.search';
import { walkArea, type Team } from './replay.walk';

const cell = (key: string): SearchCell => ({ key, areaSquareMeters: 10_000, sweepMeters: 50 });
const team = (): Team => ({ cells: [cell('a'), cell('b')], effort: newEffort() });

describe('walkArea', () => {
  it('walks the cells once in order and keeps the unfinished area', () => {
    const own = team();
    const total = newEffort();
    const touched = new Set<string>();
    expect(walkArea(own, total, 100, 1, touched)).toBeCloseTo(0);
    expect([...touched]).toEqual(['a']);
    expect(own.cells).toHaveLength(2);
    expect(total.coverage.get('a')).toBeCloseTo(0.5);
  });

  it('empties a finished area and returns the walk left over', () => {
    const own = team();
    const total = newEffort();
    expect(walkArea(own, total, 500, 0.5, new Set())).toBeCloseTo(100);
    expect(own.cells).toHaveLength(0);
    expect(total.coverage.get('b')).toBeCloseTo(0.5);
  });
});
