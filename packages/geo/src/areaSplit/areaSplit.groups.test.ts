import { describe, expect, it } from 'vitest';
import { cellKey } from '../hexGrid';
import { barrierKey, splitIntoAreas, type SplitCell } from './index';

/** A strip of cells, q from 0 to `length`, each of one effort unit. */
const strip = (length: number, groupOf: (q: number) => string): SplitCell[] =>
  Array.from({ length }, (_, q) => ({ cell: { q, r: 0 }, probability: 1, cost: 1, group: groupOf(q) }));

const groupsOf = (areas: ReturnType<typeof splitIntoAreas>, cells: SplitCell[]) =>
  areas.map((area) => new Set(area.cells.map((c) => cells.find((x) => cellKey(x.cell) === cellKey(c))?.group)));

describe('splitIntoAreas by kind of ground', () => {
  it('keeps built-up ground and open fields in different areas, where each is big enough', () => {
    const cells = strip(40, (q) => (q < 20 ? 'built' : 'open'));
    const areas = splitIntoAreas(cells, { maxCost: 30 });
    expect(areas).toHaveLength(2);
    for (const kinds of groupsOf(areas, cells)) expect(kinds.size).toBe(1);
  });

  it('joins a small patch of another kind to a neighbor instead of leaving a sliver', () => {
    const cells = strip(40, (q) => (q === 20 ? 'open' : 'built'));
    const areas = splitIntoAreas(cells, { maxCost: 50 });
    expect(areas.every((area) => area.cells.length >= 19)).toBe(true);
    expect(areas.reduce((sum, area) => sum + area.cells.length, 0)).toBe(40);
  });

  it('does not grow over a soft edge such as a main road, but joins a small side across it', () => {
    const cells = strip(40, () => 'built');
    const soft = new Set([barrierKey({ q: 19, r: 0 }, { q: 20, r: 0 })]);
    const split = splitIntoAreas(cells, { maxCost: 30, softBarriers: soft });
    expect(split).toHaveLength(2);
    for (const area of split) {
      const qs = area.cells.map((c) => c.q);
      expect(Math.max(...qs) < 20 || Math.min(...qs) >= 20).toBe(true);
    }
    const small = splitIntoAreas(
      strip(25, () => 'built'),
      { maxCost: 30, softBarriers: new Set([barrierKey({ q: 2, r: 0 }, { q: 3, r: 0 })]) },
    );
    expect(small).toHaveLength(1);
  });
});
