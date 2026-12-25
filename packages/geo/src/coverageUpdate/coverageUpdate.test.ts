import { describe, expect, it } from 'vitest';
import { COVERAGE_STRIP_WIDTH_METERS, cellPod, updateForCoverage } from './index';

const AREA = 1000;
const search = (coveredAreaPerSearcher: number[], sweepWidthMeters = 64) => ({
  areaSquareMeters: AREA,
  sweepWidthMeters,
  coveredAreaPerSearcher,
});

describe('cellPod', () => {
  it('is 0 where nobody searched', () => {
    expect(cellPod(search([]))).toBe(0);
  });

  it('is 1 - e^(-C) with C = W x (covered area / strip width) / area', () => {
    const covered = 400;
    const c = (64 * (covered / COVERAGE_STRIP_WIDTH_METERS)) / AREA;
    expect(cellPod(search([covered]))).toBeCloseTo(1 - Math.exp(-c), 10);
  });

  it('rises with a second searcher in the cell', () => {
    expect(cellPod(search([200, 200]))).toBeGreaterThan(cellPod(search([200])));
  });

  it('is the same for two searchers as for the sum of their coverage', () => {
    expect(cellPod(search([100, 100]))).toBeCloseTo(cellPod(search([200])), 10);
  });

  it('is lower where the ground hides more (narrower sweep width) and 0 on water', () => {
    expect(cellPod(search([300], 30))).toBeLessThan(cellPod(search([300], 64)));
    expect(cellPod(search([300], 0))).toBe(0);
  });

  it('never reaches 1, and ignores bad numbers', () => {
    expect(cellPod(search([AREA]))).toBeLessThan(1);
    expect(cellPod(search([Number.NaN, -5]))).toBe(0);
    expect(cellPod({ areaSquareMeters: 0, sweepWidthMeters: 64, coveredAreaPerSearcher: [10] })).toBe(0);
  });
});

describe('updateForCoverage', () => {
  it('lowers a searched cell and keeps the total at 1 with the rest of the world', () => {
    const result = updateForCoverage([0.3, 0.3, 0.3], [0.5, 0, 0], 0.1);
    expect(result.probabilities.reduce((a, b) => a + b, 0) + result.rowProbability).toBeCloseTo(1, 12);
    expect(result.probabilities[0]).toBeLessThan(result.probabilities[1] ?? 0);
  });

  it('keeps the proportions between the cells that were not searched, and the rest of the world', () => {
    const result = updateForCoverage([0.2, 0.3, 0.4], [0.8, 0, 0], 0.1);
    expect((result.probabilities[1] ?? 0) / (result.probabilities[2] ?? 1)).toBeCloseTo(0.3 / 0.4, 12);
    expect(result.rowProbability / (result.probabilities[2] ?? 1)).toBeCloseTo(0.1 / 0.4, 12);
  });

  it('follows p x (1 - POD) over the new total', () => {
    const result = updateForCoverage([0.5, 0.4], [0.5, 0], 0.1);
    const total = 0.25 + 0.4 + 0.1;
    expect(result.probabilities[0]).toBeCloseTo(0.25 / total, 12);
  });

  it('changes nothing without coverage', () => {
    const result = updateForCoverage([0.5, 0.4], [0, 0], 0.1);
    expect(result.probabilities).toEqual([0.5, 0.4]);
    expect(result.rowProbability).toBeCloseTo(0.1, 12);
  });

  it('does not divide by zero when nothing is left', () => {
    expect(updateForCoverage([0], [1], 0)).toEqual({ probabilities: [0], rowProbability: 0 });
  });
});

describe('cellPod with another strip width', () => {
  it('counts a shorter track in a wider strip, so the same covered area gives a lower chance', () => {
    const search = { areaSquareMeters: 10_000, sweepWidthMeters: 50, coveredAreaPerSearcher: [1_000] };
    expect(cellPod({ ...search, stripWidthMeters: COVERAGE_STRIP_WIDTH_METERS })).toBe(cellPod(search));
    expect(cellPod({ ...search, stripWidthMeters: 2 * COVERAGE_STRIP_WIDTH_METERS })).toBeLessThan(cellPod(search));
    expect(cellPod({ ...search, stripWidthMeters: 0 })).toBe(0);
  });
});
