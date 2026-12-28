import { describe, expect, it } from 'vitest';
import { cellKey, type HexCell } from '../hexGrid';
import { STEPS } from './graph';
import { barrierKey, splitIntoAreas, type SplitCell } from './index';

const disc = (radius: number): HexCell[] => {
  const cells: HexCell[] = [];
  for (let q = -radius; q <= radius; q++) {
    for (let r = Math.max(-radius, -q - radius); r <= Math.min(radius, -q + radius); r++) cells.push({ q, r });
  }
  return cells;
};

const uniform = (cells: HexCell[], probability = 1): SplitCell[] =>
  cells.map((cell) => ({ cell, probability, cost: 1 }));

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
    const barriers = new Set([barrierKey({ q: 4, r: 0 }, { q: 5, r: 0 })]);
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
    expect(areas.length).toBeGreaterThanOrEqual(3);
    expect(areas.length).toBeLessThanOrEqual(4);
  });

  it('handles twenty thousand cells with a large cap', () => {
    const started = Date.now();
    const areas = splitIntoAreas(uniform(disc(81)), { maxCost: 5000 });
    expect(areas.length).toBeGreaterThanOrEqual(4);
    expect(areas.length).toBeLessThanOrEqual(8);
    expect(Date.now() - started).toBeLessThan(8000);
  });

  it('keeps two separate islands apart', () => {
    const near = disc(3);
    const far = disc(3).map((cell) => ({ q: cell.q + 40, r: cell.r }));
    const areas = splitIntoAreas(uniform([...near, ...far]), { maxCost: 1000 });
    expect(areas).toHaveLength(2);
    for (const area of areas) expect(connected(area.cells)).toBe(true);
  });

  it('is the same when the input is in another order', () => {
    const input = uniform(disc(9), 1);
    const shuffled = [...input].sort(
      (a, b) => ((a.cell.q * 31 + a.cell.r * 17) % 7) - ((b.cell.q * 31 + b.cell.r * 17) % 7),
    );
    const key = (areas: ReturnType<typeof splitIntoAreas>) =>
      areas.map((area) => area.cells.map(cellKey).sort().join(';')).sort();
    expect(key(splitIntoAreas(shuffled, { maxCost: 30 }))).toEqual(key(splitIntoAreas(input, { maxCost: 30 })));
  });

  it('seeds from the peaks of the heat map', () => {
    const cells = [...Array(30).keys()].map((q) => ({
      cell: { q, r: 0 },
      probability: q === 5 || q === 24 ? 50 : 1,
      cost: 1,
    }));
    const areas = splitIntoAreas(cells, { maxCost: 15 });
    expect(areas).toHaveLength(2);
    const hasPeak = (area: { cells: HexCell[] }, q: number) => area.cells.some((cell) => cell.q === q);
    expect(areas.some((area) => hasPeak(area, 5) && !hasPeak(area, 24))).toBe(true);
  });

  it('joins a small left-over piece to a neighbor under the cap when one fits', () => {
    const areas = splitIntoAreas(uniform(disc(5)), { maxCost: 60 });
    for (const area of areas) expect(area.cost).toBeLessThanOrEqual(60);
  });

  it('copes with costs of zero, a cell dearer than the cap, and values that are not numbers', () => {
    const cells: SplitCell[] = [
      ...disc(3).map((cell) => ({ cell, probability: 0, cost: 0 })),
      { cell: { q: 10, r: 0 }, probability: 1, cost: 500 },
      { cell: { q: 11, r: 0 }, probability: Number.NaN, cost: 1 },
      { cell: { q: 12, r: 0 }, probability: 1, cost: -4 },
    ];
    const areas = splitIntoAreas(cells, { maxCost: 10 });
    expect(areas.flatMap((area) => area.cells)).toHaveLength(disc(3).length + 1);
    expect(areas.some((area) => area.cost === 500)).toBe(true);
  });

  it('gives nothing for no cells or a cap of zero', () => {
    expect(splitIntoAreas([], { maxCost: 10 })).toEqual([]);
    expect(splitIntoAreas(uniform(disc(2)), { maxCost: 0 })).toEqual([]);
  });
});
