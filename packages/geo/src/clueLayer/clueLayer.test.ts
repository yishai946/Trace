import { describe, expect, it } from 'vitest';
import { addClues } from './index';

// A line of cells 400 m apart along the equator-ish: 1 degree of longitude near 31.7 N is about 94.7 km.
const M = 1 / 94_700;
const cells = Array.from({ length: 21 }, (_, i) => ({
  center: [35 + (i - 10) * 400 * M, 31.7] as [number, number],
  p: 0.04,
}));
const OPTIONS = { cellRadiusMeters: 200, maxTotalMass: 0.5 };
const total = (r: { probabilities: number[]; rowProbability: number }) =>
  r.probabilities.reduce((a, b) => a + b, 0) + r.rowProbability;

describe('addClues', () => {
  it('changes nothing without clues', () => {
    const result = addClues(cells, 0.16, [], OPTIONS);
    expect(result.probabilities).toEqual(cells.map((c) => c.p));
    expect(result.rowProbability).toBeCloseTo(0.16, 12);
  });

  it('keeps the total at 1 and raises the cells around the clue most', () => {
    const clue = { position: [35, 31.7] as [number, number], mass: 0.1, spreadMeters: 500 };
    const result = addClues(cells, 0.16, [clue], OPTIONS);
    expect(total(result)).toBeCloseTo(1, 12);
    expect(result.probabilities[10]).toBeGreaterThan(result.probabilities[5] ?? 0);
    expect(result.probabilities[10]).toBeGreaterThan(0.04);
    expect(result.probabilities[0]).toBeLessThan(0.04);
    expect(result.applied).toEqual([true]);
  });

  it('puts the whole mass of the clue on the cells: they gain exactly what the others and the rest of the world lose', () => {
    const clue = { position: [35, 31.7] as [number, number], mass: 0.1, spreadMeters: 500 };
    const result = addClues(cells, 0.16, [clue], OPTIONS);
    expect(result.rowProbability).toBeCloseTo(0.16 * 0.9, 12);
    const gained = result.probabilities.reduce((a, b) => a + b, 0) - 0.84 * 0.9;
    expect(gained).toBeCloseTo(0.1, 12);
  });

  it('adds up several clues and holds their total to the maximum', () => {
    const clue = { position: [35, 31.7] as [number, number], mass: 0.4, spreadMeters: 500 };
    const result = addClues(cells, 0.16, [clue, clue], OPTIONS);
    expect(total(result)).toBeCloseTo(1, 12);
    expect(result.rowProbability).toBeCloseTo(0.16 * 0.5, 12);
  });

  it('ignores a clue the map does not reach, and says so', () => {
    const far = { position: [36, 32] as [number, number], mass: 0.1, spreadMeters: 500 };
    const result = addClues(cells, 0.16, [far], OPTIONS);
    expect(result.applied).toEqual([false]);
    expect(result.probabilities).toEqual(cells.map((c) => c.p));
    expect(result.rowProbability).toBeCloseTo(0.16, 12);
  });

  it('spreads at least over one cell, however narrow the clue says it is', () => {
    const clue = { position: [35 + 100 * M, 31.7] as [number, number], mass: 0.1, spreadMeters: 1 };
    const result = addClues(cells, 0.16, [clue], OPTIONS);
    expect(total(result)).toBeCloseTo(1, 12);
    expect(result.probabilities[10]).toBeGreaterThan(0.04);
  });
});
