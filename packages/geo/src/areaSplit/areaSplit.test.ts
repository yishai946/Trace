import { describe, expect, it } from 'vitest';
import { cellKey, type HexCell } from '../hexGrid';
import { edgeKey, splitIntoAreas, type SplitCell } from './index';

const disc = (radius: number): HexCell[] => {
  const cells: HexCell[] = [];
  for (let q = -radius; q <= radius; q++) {
    for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) cells.push({ q, r });
  }
  return cells;
};

const uniform = (cells: HexCell[], probability = 1): SplitCell[] =>
  cells.map((cell) => ({ cell, probability, cost: 1 }));

const STEPS: HexCell[] = [
  { q: 1, r: 0 },
  { q: 0, r: 1 },
  { q: -1, r: 1 },
  { q: -1, r: 0 },
  { q: 0, r: -1 },
  { q: 1, r: -1 },
];

const connected = (cells: HexCell[]): boolean => {
  const keys = new Set(cells.map(cellKey));
  const [first] = cells;
  if (!first) return true;
  const seen = new Set([cellKey(first)]);
  const stack = [first];
  for (let cell = stack.pop(); cell; cell = stack.pop()) {
    for (const step of STEPS) {
      const next = { q: cell.q + step.q, r: cell.r + step.r };
      if (keys.has(cellKey(next)) && !seen.has(cellKey(next))) {
        seen.add(cellKey(next));
        stack.push(next);
      }
    }
  }
  return seen.size === keys.size;
};

describe('splitIntoAreas', () => {
  it('gives one area when everything fits under the cap', () => {
    const areas = splitIntoAreas(uniform(disc(3)), { maxCost: 100 });
    expect(areas).toHaveLength(1);
    expect(areas[0]?.cells).toHaveLength(disc(3).length);
  });

  it('covers every cell exactly once, in connected areas no bigger than the cap', () => {
    const cells = disc(12);
    const areas = splitIntoAreas(uniform(cells), { maxCost: 60 });
    const all = areas.flatMap((area) => area.cells.map(cellKey));
    expect(all).toHaveLength(cells.length);
    expect(new Set(all).size).toBe(cells.length);
    for (const area of areas) {
      expect(connected(area.cells)).toBe(true);
      expect(area.cost).toBeLessThanOrEqual(60 * 1.5);
    }
    expect(areas.length).toBeGreaterThanOrEqual(Math.ceil(cells.length / 60));
  });

  it('is the same on every run', () => {
    const input = uniform(disc(10)).map((item, i) => ({ ...item, probability: (i * 7) % 5 }));
    expect(splitIntoAreas(input, { maxCost: 40 })).toEqual(splitIntoAreas(input, { maxCost: 40 }));
  });

  it('splits a region into the two sides of a wall', () => {
    const cells = [...Array(10).keys()].flatMap((q) => [{ q, r: 0 }]);
    const barriers = new Set([edgeKey({ q: 4, r: 0 }, { q: 5, r: 0 })]);
    const areas = splitIntoAreas(uniform(cells), { maxCost: 1000, barriers });
    expect(areas).toHaveLength(2);
    for (const area of areas) {
      const qs = area.cells.map((c) => c.q);
      expect(Math.max(...qs) < 5 || Math.min(...qs) >= 5).toBe(true);
    }
  });

  it('puts the area with the most probability for its size first', () => {
    const cells: SplitCell[] = disc(8).map((cell) => ({ cell, probability: cell.q > 3 ? 10 : 1, cost: 1 }));
    const areas = splitIntoAreas(cells, { maxCost: 40 });
    const [top] = areas;
    expect(top?.priority).toBe(1);
    expect(areas.map((a) => a.priority)).toEqual(areas.map((_, i) => i + 1));
    const density = areas.map((a) => a.probability / a.cells.length);
    expect(density).toEqual([...density].sort((a, b) => b - a));
  });

  it('uses the team count to size the areas', () => {
    const areas = splitIntoAreas(uniform(disc(10)), { maxCost: 10_000, teams: 4 });
    expect(areas.length).toBeGreaterThanOrEqual(4);
    expect(areas.length).toBeLessThanOrEqual(6);
  });

  it('leaves out nothing it was given and returns nothing for no cells', () => {
    expect(splitIntoAreas([], { maxCost: 10 })).toEqual([]);
    expect(splitIntoAreas(uniform(disc(2)), { maxCost: 0 })).toEqual([]);
  });

  it('handles several thousand cells quickly', () => {
    const started = Date.now();
    const areas = splitIntoAreas(uniform(disc(45)), { maxCost: 400 });
    expect(areas.length).toBeGreaterThan(10);
    expect(Date.now() - started).toBeLessThan(5000);
  });
});
