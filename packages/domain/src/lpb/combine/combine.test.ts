import { describe, expect, it } from 'vitest';
import { distanceModel } from '../distance';
import { combineLayers, type CombineCell } from './index';

const model = distanceModel('hiker', { climate: 'temperate', terrain: 'mountain' });

/** A square grid of cells with a weight function, around the origin, each 100 m wide. */
function grid(weight: (x: number, y: number) => number, extent = model.maxMeters, step = 200): CombineCell[] {
  const cells: CombineCell[] = [];
  for (let x = -extent; x <= extent; x += step) {
    for (let y = -extent; y <= extent; y += step) {
      cells.push({ distanceMeters: Math.hypot(x, y), areaSquareMeters: step * step, weight: weight(x, y) });
    }
  }
  return cells;
}

describe('combineLayers', () => {
  const cells = grid(() => 1);

  it('puts the mass of the distance model inside each radius, to within the cells at its edge', () => {
    const result = combineLayers(cells, model);
    for (const meters of [1_000, 3_000, 6_000, 10_000, 18_000]) {
      const inside = cells.reduce(
        (total, cell, i) => (cell.distanceMeters <= meters ? total + (result.probabilities[i] ?? 0) : total),
        0,
      );
      expect(Math.abs(inside - model.cdf(meters))).toBeLessThan(0.01);
    }
  });

  it('keeps the total of the cells and the rest of the world at 1', () => {
    const result = combineLayers(cells, model);
    const total = result.probabilities.reduce((sum, value) => sum + value, 0) + result.rowProbability;
    expect(total).toBeCloseTo(1, 9);
    expect(result.rowProbability).toBeGreaterThanOrEqual(model.rowProbability - 1e-12);
  });

  it('does not change the distribution by distance when the weights change', () => {
    const flat = combineLayers(cells, model);
    const skewedCells = grid((x, y) => (x > 0 ? 3 : 0.5) * (y > 1000 ? 0 : 1) + 0.1);
    const skewed = combineLayers(skewedCells, model);
    const within = (list: readonly CombineCell[], p: readonly number[], meters: number) =>
      list.reduce((total, cell, i) => (cell.distanceMeters <= meters ? total + (p[i] ?? 0) : total), 0);
    for (const meters of [1_000, 3_000, 6_000, 10_000, 18_000]) {
      const a = within(cells, flat.probabilities, meters);
      const b = within(skewedCells, skewed.probabilities, meters);
      expect(Math.abs(a - b)).toBeLessThan(0.01);
    }
  });

  it('shares a ring by weight and area, and gives zero to a weight of zero', () => {
    const ring = [
      { distanceMeters: 2500, areaSquareMeters: 100, weight: 1 },
      { distanceMeters: 2501, areaSquareMeters: 100, weight: 3 },
      { distanceMeters: 2502, areaSquareMeters: 200, weight: 1 },
      { distanceMeters: 2503, areaSquareMeters: 100, weight: 0 },
    ];
    const { probabilities } = combineLayers(ring, model, { ringWidthMeters: 1_000 });
    const [a = 0, b = 0, c = 0, d = 0] = probabilities;
    expect(b / a).toBeCloseTo(3, 9);
    expect(c / a).toBeCloseTo(2, 9);
    expect(d).toBe(0);
  });

  it('sends the mass of a ring that is all blocked to the rest of the world', () => {
    const blocked = grid((x, y) => (Math.hypot(x, y) > 4000 && Math.hypot(x, y) < 6000 ? 0 : 1));
    const open = combineLayers(cells, model);
    const result = combineLayers(blocked, model);
    expect(result.rowProbability).toBeGreaterThan(open.rowProbability + 0.01);
    const total = result.probabilities.reduce((sum, value) => sum + value, 0) + result.rowProbability;
    expect(total).toBeCloseTo(1, 9);
    expect(result.rings.some((ring) => ring.movedToRow)).toBe(true);
  });

  it('gives cells past the map edge nothing, and a ring with no cells goes to the rest of the world', () => {
    const far = { distanceMeters: model.maxMeters * 2, areaSquareMeters: 100, weight: 1 };
    const result = combineLayers([far], model);
    expect(result.probabilities).toEqual([0]);
    expect(result.rowProbability).toBeCloseTo(1, 12);
  });

  it('does not lose the mass of rings that are narrower than the gap between cells (#876)', () => {
    // A cell every 700 m on a line: the 100 default rings are about 220 m wide, so most of them hold no cell.
    const sparse: CombineCell[] = Array.from({ length: 40 }, (_, index) => ({
      distanceMeters: index * 700,
      areaSquareMeters: 1,
      weight: 1,
    }));
    const result = combineLayers(sparse, model);
    expect(result.rings.every((ring) => ring.cells > 0)).toBe(true);
    expect(result.rowProbability).toBeCloseTo(model.rowProbability, 9);
    const total = result.probabilities.reduce((sum, value) => sum + value, 0) + result.rowProbability;
    expect(total).toBeCloseTo(1, 9);
    expect(result.rings[0]?.fromMeters).toBe(0);
    expect(result.rings.at(-1)?.toMeters).toBe(model.maxMeters);
  });

  it('moves little when a ring edge moves a little, even for cells wider than a ring (#878)', () => {
    // Cells 500 m wide on a square lattice, rings 150 m wide: each cell reaches several rings.
    const wide: CombineCell[] = [];
    for (let x = -20_000; x <= 20_000; x += 500) {
      for (let y = -20_000; y <= 20_000; y += 500) {
        wide.push({
          distanceMeters: Math.hypot(x, y),
          areaSquareMeters: 500 * 500,
          weight: 1 + ((x + y) % 3 === 0 ? 1 : 0),
        });
      }
    }
    const before = combineLayers(wide, model, { ringWidthMeters: 150 });
    const after = combineLayers(wide, model, { ringWidthMeters: 150.15 });
    const largest = Math.max(...before.probabilities.map((p, i) => Math.abs(p - (after.probabilities[i] ?? 0))));
    const biggest = Math.max(...before.probabilities);
    expect(largest).toBeLessThan(biggest * 0.02);
    expect(before.rowProbability).toBeCloseTo(model.rowProbability, 6);
  });

  it('rejects a negative or missing weight and a non-positive area', () => {
    expect(() => combineLayers([{ distanceMeters: 10, areaSquareMeters: 1, weight: -1 }], model)).toThrow();
    expect(() => combineLayers([{ distanceMeters: 10, areaSquareMeters: 0, weight: 1 }], model)).toThrow();
    expect(() => combineLayers([{ distanceMeters: 10, areaSquareMeters: 1, weight: Number.NaN }], model)).toThrow();
    expect(() => combineLayers([{ distanceMeters: 10, areaSquareMeters: Infinity, weight: 1 }], model)).toThrow();
  });

  it('rejects a ring width that is not a positive number', () => {
    const cell = { distanceMeters: 10, areaSquareMeters: 1, weight: 1 };
    for (const ringWidthMeters of [-5, 0, Number.NaN, Infinity]) {
      expect(() => combineLayers([cell], model, { ringWidthMeters })).toThrow(RangeError);
    }
  });
});
