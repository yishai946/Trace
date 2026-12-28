import type { ProbabilityMap } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { probabilityOverlay } from './index';

const map: ProbabilityMap = {
  version: 1,
  createdAt: '2026-12-25T10:00:00.000Z',
  updatedAt: '2026-12-25T10:00:00.000Z',
  origin: [34.78, 32.08],
  cellSizeMeters: 30,
  radius95Meters: 100,
  rangeRadiusMeters: 120,
  rowProbability: 0.02,
  terrain: 'ready',
  cells: [
    { q: 0, r: 0, p: 0.4, pInitial: 0.4, weight: 1.5 },
    { q: 1, r: 0, p: 0.1, pInitial: 0.1, weight: 1 },
    { q: 5, r: 0, p: 0.025, pInitial: 0.025, weight: 0.8 },
  ],
  containment: [
    { level: 0.25, cells: 1, minProbability: 0.4 },
    { level: 0.5, cells: 2, minProbability: 0.1 },
    { level: 0.95, cells: 3, minProbability: null },
  ],
};

describe('probabilityOverlay', () => {
  const overlay = probabilityOverlay(map);

  it('gives each cell a ring and a heat from the Containment area it reaches, falling smoothly between them', () => {
    expect(overlay.cells).toHaveLength(3);
    expect(overlay.cells[0]?.heat).toBe(1);
    expect(overlay.cells[1]?.heat).toBeCloseTo(0.8, 5);
    // 0.025 is a quarter of the way down the 50% area's smallest cell, on the logarithm of the probability.
    expect(overlay.cells[2]?.heat).toBeCloseTo(0.8 * (1 - Math.log(0.1 / 0.025) / Math.log(10)), 5);
    expect(overlay.cells[0]?.ring).toHaveLength(7);
  });

  it('keeps a cell of the 75% area hotter than one of the 95% area and both above the rest', () => {
    const levels = {
      ...map,
      containment: [
        { level: 0.25, cells: 1, minProbability: 0.4 },
        { level: 0.5, cells: 2, minProbability: 0.1 },
        { level: 0.75, cells: 3, minProbability: 0.02 },
        { level: 0.95, cells: 3, minProbability: 0.01 },
      ],
    };
    const [high, medium, rest] = probabilityOverlay({
      ...levels,
      cells: [
        { q: 0, r: 0, p: 0.02, pInitial: 0.02, weight: 1 },
        { q: 1, r: 0, p: 0.01, pInitial: 0.01, weight: 1 },
        { q: 2, r: 0, p: 0.0001, pInitial: 0.0001, weight: 1 },
      ],
    }).cells;
    expect(high?.heat).toBeCloseTo(0.55, 5);
    expect(medium?.heat).toBeCloseTo(0.3, 5);
    expect(rest?.heat).toBeLessThan(0.05);
  });

  it('does not depend on the order of the levels, and ignores a level the cells do not reach', () => {
    const shuffled = probabilityOverlay({
      ...map,
      containment: [
        { level: 0.95, cells: 3, minProbability: null },
        { level: 0.5, cells: 2, minProbability: 0.1 },
        { level: 0.25, cells: 1, minProbability: 0.4 },
      ],
    });
    expect(shuffled.cells.map((cell) => cell.heat)).toEqual(overlay.cells.map((cell) => cell.heat));
  });

  it('still outlines a Containment area of a single cell', () => {
    const one = probabilityOverlay({ ...map, cells: map.cells.slice(0, 1), containment: map.containment.slice(0, 1) });
    expect(one.containment[0]?.rings).toHaveLength(1);
  });

  it('falls back to the square root of the share of the hottest cell without a Containment area', () => {
    const bare = probabilityOverlay({ ...map, containment: [] });
    expect(bare.cells.map((cell) => cell.heat)).toEqual([1, expect.closeTo(0.5, 5), expect.closeTo(0.25, 5)]);
  });

  it('keeps the cell numbers the tooltip shows', () => {
    expect(overlay.cells[0]).toMatchObject({ q: 0, r: 0, p: 0.4, weight: 1.5 });
  });

  it('marks as our estimate the cells past the book 95% radius', () => {
    expect(overlay.cells.map((cell) => cell.estimate)).toEqual([false, false, true]);
  });

  it('outlines each level the cells reach, and leaves out a level they do not reach', () => {
    const disc = [
      [0, 0],
      [1, 0],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [0, -1],
      [1, -1],
    ].map(([q = 0, r = 0]) => ({
      q,
      r,
      p: 0.1,
      pInitial: 0.1,
      weight: 1,
    }));
    const shown = probabilityOverlay({
      ...map,
      cells: disc,
      containment: [
        { level: 0.5, cells: 7, minProbability: 0.1 },
        { level: 0.95, cells: 7, minProbability: null },
      ],
    });
    expect(shown.containment.map((line) => line.level)).toEqual([0.5]);
    expect(shown.containment[0]?.rings).toHaveLength(1);
    expect(shown.containment[0]?.rings[0]).toHaveLength(19);
  });

  it('draws a hole of one cell and an island of two cells as part of the area, not as hexagons of their own', () => {
    const area = [
      [0, 0],
      [1, 0],
      [0, 1],
      [-1, 1],
      [-1, 0],
      [0, -1],
      [1, -1],
      [2, -1],
      [1, 1],
      [-2, 1],
      [-2, 2],
    ];
    const cells = [...area, [10, 10], [11, 10]].map(([q = 0, r = 0]) => ({ q, r, p: 0.1, pInitial: 0.1, weight: 1 }));
    const holed = cells.filter((cell) => !(cell.q === 0 && cell.r === 0));
    const shown = probabilityOverlay({
      ...map,
      cells: holed,
      containment: [{ level: 0.5, cells: holed.length, minProbability: 0.1 }],
    });
    expect(shown.containment[0]?.rings).toHaveLength(1);
  });

  it('is empty and not hot without cells', () => {
    expect(probabilityOverlay({ ...map, cells: [], containment: [] })).toEqual({
      cells: [],
      containment: [],
      patches: [],
    });
  });
});
