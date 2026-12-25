import { describe, expect, it } from 'vitest';
import { HEX_AREA_SQUARE_METERS, HEX_CIRCUMRADIUS_METERS, cellKey, cellsAlongPath, hexCenter } from '../hexGrid';
import { distanceMeters } from '../geometry';
import { probabilityCellArea } from '../probabilityGrid';
import type { LngLat } from '../types';
import {
  ADAPTIVE_RANGE_MARGIN,
  MIN_PROBABILITY_CELL_CIRCUMRADIUS_METERS,
  adaptiveCellFactor,
  adaptiveCellSize,
  buildProbabilityGrid,
  cellDensity,
  coverageByProbabilityCell,
  probabilityOfDensity,
  rangeRadius,
} from './index';

const ORIGIN: LngLat = [34.78, 32.08];
/** Radii of the 95th percentile, from a small walker's to the widest adult categories, meters. */
const RADII = [300, 1_000, 3_000, 10_000, 30_000];

describe('adaptiveGrid', () => {
  it('extends the map range by 20% beyond the book radius', () => {
    expect(ADAPTIVE_RANGE_MARGIN).toBe(0.2);
    expect(rangeRadius(10_000)).toBeCloseTo(12_000, 6);
    expect(rangeRadius(0)).toBe(0);
  });

  it('treats an infinite, NaN or negative radius as no range, so the grid cannot hang', () => {
    for (const radius of [Number.POSITIVE_INFINITY, Number.NaN, -1]) {
      expect(rangeRadius(radius)).toBe(0);
      expect(buildProbabilityGrid(ORIGIN, radius).cells).toEqual([{ q: 0, r: 0 }]);
    }
  });

  describe('cell size', () => {
    it('never goes below 24 m, even for a tiny radius', () => {
      expect(MIN_PROBABILITY_CELL_CIRCUMRADIUS_METERS).toBe(24);
      expect(adaptiveCellSize(100)).toBe(24);
      expect(adaptiveCellSize(0)).toBe(24);
    });

    it('is a whole multiple of the coverage cell, so coverage cells merge into it', () => {
      for (const radius of RADII) {
        const factor = adaptiveCellFactor(radius);
        expect(Number.isInteger(factor)).toBe(true);
        expect(adaptiveCellSize(radius)).toBeCloseTo(factor * HEX_CIRCUMRADIUS_METERS, 9);
        expect(probabilityCellArea(adaptiveCellSize(radius))).toBeCloseTo(factor ** 2 * HEX_AREA_SQUARE_METERS, 6);
      }
    });

    it('is about 2% of the radius once above the minimum, and grows with it', () => {
      for (const radius of [3_000, 10_000, 30_000]) {
        expect(adaptiveCellSize(radius) / radius).toBeGreaterThan(0.02 - HEX_CIRCUMRADIUS_METERS / radius);
        expect(adaptiveCellSize(radius) / radius).toBeLessThan(0.02 + HEX_CIRCUMRADIUS_METERS / radius);
      }
      const sizes = RADII.map(adaptiveCellSize);
      expect([...sizes].sort((a, b) => a - b)).toEqual(sizes);
    });

    it('rejects a radius that is not a number or negative by using the minimum', () => {
      expect(adaptiveCellSize(-5)).toBe(24);
      expect(adaptiveCellSize(Number.NaN)).toBe(24);
    });
  });

  describe('buildProbabilityGrid', () => {
    it('keeps the cell count in a fixed band for every category radius', () => {
      for (const radius of [3_000, 10_000, 30_000, 100_000]) {
        const { cells } = buildProbabilityGrid(ORIGIN, radius);
        expect(cells.length).toBeGreaterThan(1_000);
        expect(cells.length).toBeLessThan(10_000);
      }
    });

    it('stays far below 200,000 cells for the widest category and builds within the budget', () => {
      const started = Date.now();
      const { cells } = buildProbabilityGrid(ORIGIN, 100_000);
      expect(Date.now() - started).toBeLessThan(1_000);
      expect(cells.length).toBeLessThan(200_000);
    });

    it('covers the whole range and no more: the circle of radius 1.2 times the book radius', () => {
      const radius = 4_000;
      const grid = buildProbabilityGrid(ORIGIN, radius);
      expect(grid.rangeRadiusMeters).toBeCloseTo(4_800, 6);
      expect(new Set(grid.cells.map(cellKey)).size).toBe(grid.cells.length);
      const area = grid.cells.length * grid.cellAreaSquareMeters;
      const expected = Math.PI * grid.rangeRadiusMeters ** 2;
      expect(Math.abs(area - expected) / expected).toBeLessThan(0.02);
      for (const cell of grid.cells) {
        expect(distanceMeters(ORIGIN, hexCenter(ORIGIN, cell, grid.size))).toBeLessThanOrEqual(
          grid.rangeRadiusMeters + 1e-6,
        );
      }
    });

    it('describes the grid so a probability step can use it', () => {
      const grid = buildProbabilityGrid(ORIGIN, 10_000);
      expect(grid.origin).toEqual(ORIGIN);
      expect(grid.size).toBe(adaptiveCellSize(10_000));
      expect(grid.factor).toBe(adaptiveCellFactor(10_000));
      expect(grid.cellAreaSquareMeters).toBeCloseTo(probabilityCellArea(grid.size), 6);
    });
  });

  describe('coverageByProbabilityCell', () => {
    const grid = buildProbabilityGrid(ORIGIN, 2_000);
    const walk: LngLat[] = [ORIGIN, [34.7815, 32.0815], [34.783, 32.084]];
    const covered = cellsAlongPath(ORIGIN, walk);

    it('keeps every covered cell: the counts add up and none is lost', () => {
      const byCell = coverageByProbabilityCell(ORIGIN, covered, grid);
      const total = [...byCell.values()].reduce((sum, entry) => sum + entry.coveredCells, 0);
      expect(total).toBe(covered.length);
      const area = [...byCell.values()].reduce((sum, entry) => sum + entry.coveredAreaSquareMeters, 0);
      expect(area).toBeCloseTo(covered.length * HEX_AREA_SQUARE_METERS, 6);
    });

    it('gives each probability cell a fraction between 0 and 1 of its area', () => {
      const byCell = coverageByProbabilityCell(ORIGIN, covered, grid);
      expect(byCell.size).toBeGreaterThan(0);
      for (const entry of byCell.values()) {
        expect(entry.fraction).toBeGreaterThan(0);
        expect(entry.fraction).toBeLessThanOrEqual(1);
        expect(entry.fraction).toBeCloseTo(entry.coveredAreaSquareMeters / grid.cellAreaSquareMeters, 9);
      }
    });

    it('counts a repeated cell once and handles no coverage', () => {
      const doubled = coverageByProbabilityCell(ORIGIN, [...covered, ...covered], grid);
      const single = coverageByProbabilityCell(ORIGIN, covered, grid);
      expect([...doubled.values()].map((e) => e.coveredCells)).toEqual([...single.values()].map((e) => e.coveredCells));
      expect(coverageByProbabilityCell(ORIGIN, [], grid).size).toBe(0);
    });

    it('works when the coverage grid has another origin than the probability grid', () => {
      const other: LngLat = [34.79, 32.09];
      const walkCells = cellsAlongPath(other, [other, [34.7915, 32.0915]]);
      const far = buildProbabilityGrid(ORIGIN, 3_000);
      const byCell = coverageByProbabilityCell(other, walkCells, far);
      const total = [...byCell.values()].reduce((sum, entry) => sum + entry.coveredCells, 0);
      expect(total).toBe(walkCells.length);
    });
  });

  describe('density', () => {
    it('divides a probability by the cell area and back', () => {
      const size = adaptiveCellSize(10_000);
      const density = cellDensity(0.01, size);
      expect(density).toBeCloseTo(0.01 / probabilityCellArea(size), 15);
      expect(probabilityOfDensity(density, size)).toBeCloseTo(0.01, 12);
    });

    it('makes a coarse and a fine cell with the same ground probability comparable', () => {
      const fine = cellDensity(0.01, 24);
      const coarse = cellDensity(0.01 * (96 / 24) ** 2, 96);
      expect(coarse).toBeCloseTo(fine, 15);
    });
  });
});

describe('adaptiveGrid with another margin', () => {
  it('reaches as far past the book radius as the margin says', () => {
    expect(rangeRadius(1000, 0.5)).toBe(1500);
    expect(rangeRadius(1000)).toBe(rangeRadius(1000, ADAPTIVE_RANGE_MARGIN));
    expect(buildProbabilityGrid([34.8, 32], 1000, 0.5).rangeRadiusMeters).toBe(1500);
  });
});
