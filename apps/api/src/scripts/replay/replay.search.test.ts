import { describe, expect, it } from 'vitest';
import { newEffort, remaining, search, type SearchCell } from './replay.search';

const cell = (key: string, sweepMeters = 50): SearchCell => ({ key, areaSquareMeters: 10_000, sweepMeters });
const p: Record<string, number> = { low: 0.3, high: 0.5, water: 0.9 };
const score = (c: SearchCell, coverage: number) => remaining(p[c.key] ?? 0, coverage);

describe('search', () => {
  it('walks the most probable searchable cell first and finishes its pass', () => {
    const effort = newEffort();
    const cells = [cell('low'), cell('high'), cell('water', 0)];
    expect([...search(effort, cells, score, 100, 1)]).toEqual(['high']);
    expect(effort.coverage.get('high')).toBeCloseTo(0.5);
    expect([...search(effort, cells, score, 200, 1)]).toEqual(['high', 'low']);
    expect(effort.coverage.get('high')).toBeCloseTo(1);
    expect(effort.coverage.get('low')).toBeCloseTo(0.5);
  });

  it('covers less at night for the same walk', () => {
    const effort = newEffort();
    search(effort, [cell('high')], score, 200, 0.25);
    expect(effort.coverage.get('high')).toBeCloseTo(0.25);
  });

  it('walks nothing when no cell has probability left', () => {
    expect(search(newEffort(), [cell('none')], score, 100, 1).size).toBe(0);
  });
});
