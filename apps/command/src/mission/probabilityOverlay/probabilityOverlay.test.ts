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

  it('gives each cell a ring and a heat of 1 at the hottest cell, falling without steps by the square root', () => {
    expect(overlay.cells).toHaveLength(3);
    expect(overlay.cells[0]?.heat).toBe(1);
    expect(overlay.cells[1]?.heat).toBeCloseTo(0.5, 5);
    expect(overlay.cells[2]?.heat).toBeCloseTo(0.25, 5);
    expect(overlay.cells[0]?.ring).toHaveLength(7);
  });

  it('keeps the cell numbers the tooltip shows', () => {
    expect(overlay.cells[0]).toMatchObject({ q: 0, r: 0, p: 0.4, weight: 1.5 });
  });

  it('marks as our estimate the cells past the book 95% radius', () => {
    expect(overlay.cells.map((cell) => cell.estimate)).toEqual([false, false, true]);
  });

  it('outlines each level the cells reach, and leaves out a level they do not reach', () => {
    expect(overlay.containment.map((line) => line.level)).toEqual([0.25, 0.5]);
    expect(overlay.containment[0]?.rings).toHaveLength(1);
    expect(overlay.containment[1]?.rings[0]).toHaveLength(11);
  });

  it('is empty and not hot without cells', () => {
    expect(probabilityOverlay({ ...map, cells: [], containment: [] })).toEqual({ cells: [], containment: [] });
  });
});
