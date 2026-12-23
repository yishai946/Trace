import { describe, expect, it } from 'vitest';
import type { LngLat } from '../types';
import { HEX_AREA_SQUARE_METERS, HEX_CIRCUMRADIUS_METERS, HEX_COARSE_FACTOR, cellKey, hexCenter } from '../hexGrid';
import { distanceMeters } from '../geometry';
import {
  PROBABILITY_CELL_CIRCUMRADIUS_METERS,
  cellsWithinRadius,
  coveredFraction,
  probabilityCellArea,
  probabilityCellOf,
} from './index';

const ORIGIN: LngLat = [34.78, 32.08];
const SIZE = PROBABILITY_CELL_CIRCUMRADIUS_METERS;
const GRIDS = { coverageOrigin: ORIGIN, probabilityOrigin: ORIGIN };

describe('probabilityGrid', () => {
  it('defaults to the coarse cell of the coverage grid', () => {
    expect(SIZE).toBe(HEX_CIRCUMRADIUS_METERS * HEX_COARSE_FACTOR);
    expect(probabilityCellArea()).toBeCloseTo(HEX_AREA_SQUARE_METERS * HEX_COARSE_FACTOR ** 2, 6);
  });

  describe('cellsWithinRadius', () => {
    it('returns the center cell for a radius of zero and nothing for a negative one', () => {
      expect(cellsWithinRadius(ORIGIN, 0)).toEqual([{ q: 0, r: 0 }]);
      expect(cellsWithinRadius(ORIGIN, -5)).toEqual([]);
    });

    it('matches the circle area and has no cell twice', () => {
      const radius = 5000;
      const cells = cellsWithinRadius(ORIGIN, radius);
      expect(new Set(cells.map(cellKey)).size).toBe(cells.length);
      const expected = (Math.PI * radius ** 2) / probabilityCellArea();
      expect(Math.abs(cells.length - expected) / expected).toBeLessThan(0.02);
    });

    it('keeps every cell center inside the radius and misses none at the edge', () => {
      const radius = 500;
      const cells = cellsWithinRadius(ORIGIN, radius, 20);
      for (const cell of cells)
        expect(distanceMeters(hexCenter(ORIGIN, cell, 20), ORIGIN)).toBeLessThanOrEqual(radius + 0.5);
      const keys = new Set(cells.map(cellKey));
      for (let q = -40; q <= 40; q++) {
        for (let r = -40; r <= 40; r++) {
          const inside = distanceMeters(hexCenter(ORIGIN, { q, r }, 20), ORIGIN) <= radius - 0.5;
          if (inside) expect(keys.has(cellKey({ q, r }))).toBe(true);
        }
      }
    });

    it('creates 200,000 cells in under a second', () => {
      const radius = Math.sqrt((200_000 * probabilityCellArea()) / Math.PI);
      const start = Date.now();
      const cells = cellsWithinRadius(ORIGIN, radius);
      expect(Date.now() - start).toBeLessThan(1000);
      expect(cells.length).toBeGreaterThan(190_000);
    });
  });

  describe('probabilityCellOf', () => {
    it('maps the center coverage cell to the center probability cell', () => {
      expect(probabilityCellOf(ORIGIN, { q: 0, r: 0 }, ORIGIN)).toEqual({ q: 0, r: 0 });
    });

    it('maps a coverage cell to exactly one probability cell that holds its center', () => {
      const cell = probabilityCellOf(ORIGIN, { q: 37, r: -12 }, ORIGIN);
      const coverageCenter = hexCenter(ORIGIN, { q: 37, r: -12 });
      expect(distanceMeters(hexCenter(ORIGIN, cell, SIZE), coverageCenter)).toBeLessThanOrEqual(SIZE + 0.01);
    });

    it('works when the coverage grid has its own origin', () => {
      const coverageOrigin: LngLat = [ORIGIN[0] + 0.01, ORIGIN[1] + 0.005];
      const cell = probabilityCellOf(coverageOrigin, { q: 3, r: 4 }, ORIGIN);
      const coverageCenter = hexCenter(coverageOrigin, { q: 3, r: 4 });
      expect(distanceMeters(hexCenter(ORIGIN, cell, SIZE), coverageCenter)).toBeLessThanOrEqual(SIZE + 0.01);
    });
  });

  describe('coveredFraction', () => {
    const target = { q: 2, r: -1 };
    it('is 0 with no coverage cells and 1 when every coverage cell of the cell is covered', () => {
      expect(coveredFraction(GRIDS, [], target)).toBe(0);
      const all = [];
      for (let q = -80; q <= 80; q++) {
        for (let r = -80; r <= 80; r++) {
          if (cellKey(probabilityCellOf(ORIGIN, { q, r }, ORIGIN)) === cellKey(target)) all.push({ q, r });
        }
      }
      expect(all.length).toBeGreaterThan(10);
      expect(coveredFraction(GRIDS, all, target)).toBeCloseTo(1, 1);
      expect(coveredFraction(GRIDS, all.slice(0, all.length / 2), target)).toBeCloseTo(0.5, 1);
    });

    it('stays between 0 and 1, counts a repeated cell once and ignores cells of other probability cells', () => {
      const one = { q: 0, r: 0 };
      const f = coveredFraction(GRIDS, [one, one, one], { q: 0, r: 0 });
      expect(f).toBeGreaterThan(0);
      expect(f).toBeLessThan(0.2);
      expect(coveredFraction(GRIDS, [one], { q: 5, r: 5 })).toBe(0);
    });
  });
});
