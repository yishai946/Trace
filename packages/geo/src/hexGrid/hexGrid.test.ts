import { describe, expect, it } from 'vitest';
import { distanceMeters } from '../geometry';
import type { LngLat, Polygon } from '../types';
import {
  HEX_AREA_SQUARE_METERS,
  HEX_CIRCUMRADIUS_METERS,
  HEX_COARSE_FACTOR,
  coarseCell,
  cellKey,
  cellsAlongPath,
  cellsOfPolygon,
  hexCenter,
  hexCorners,
  hexOfPoint,
} from './index';

const ORIGIN: LngLat = [34.78, 32.08];
const M_LAT = 111_195;
const M_LNG = 111_195 * Math.cos((32.08 * Math.PI) / 180);

/** A point `east`, `north` meters from the origin. */
function at(east: number, north: number): LngLat {
  return [ORIGIN[0] + east / M_LNG, ORIGIN[1] + north / M_LAT];
}

function square(side: number): Polygon {
  const ring = [at(0, 0), at(side, 0), at(side, side), at(0, side), at(0, 0)];
  return { type: 'Polygon', coordinates: [ring] };
}

describe('hexGrid', () => {
  it('has a 6 m circumradius and the matching area', () => {
    expect(HEX_CIRCUMRADIUS_METERS).toBe(6);
    expect(HEX_AREA_SQUARE_METERS).toBeCloseTo(93.53, 1);
  });

  it('puts the origin at the center of cell 0,0', () => {
    expect(hexOfPoint(ORIGIN, ORIGIN)).toEqual({ q: 0, r: 0 });
    expect(distanceMeters(hexCenter(ORIGIN, { q: 0, r: 0 }), ORIGIN)).toBeLessThan(0.01);
  });

  it('gives a hexagon whose corners are 6 m from its center and that closes', () => {
    const corners = hexCorners(ORIGIN, { q: 2, r: -1 });
    expect(corners).toHaveLength(7);
    expect(corners[0]).toEqual(corners[6]);
    const center = hexCenter(ORIGIN, { q: 2, r: -1 });
    for (const corner of corners) expect(distanceMeters(center, corner)).toBeCloseTo(6, 1);
  });

  it('maps a point back to the cell whose center is nearest', () => {
    for (const cell of [
      { q: 0, r: 0 },
      { q: 3, r: -2 },
      { q: -5, r: 7 },
    ]) {
      const center = hexCenter(ORIGIN, cell);
      expect(hexOfPoint(ORIGIN, center)).toEqual(cell);
      const [lng, lat] = center;
      expect(hexOfPoint(ORIGIN, [lng + 1 / M_LNG, lat + 1 / M_LAT])).toEqual(cell);
    }
  });

  it('makes neighbouring centers sqrt(3) * 6 m apart', () => {
    const a = hexCenter(ORIGIN, { q: 0, r: 0 });
    for (const next of [
      { q: 1, r: 0 },
      { q: 0, r: 1 },
      { q: -1, r: 1 },
    ]) {
      expect(distanceMeters(a, hexCenter(ORIGIN, next))).toBeCloseTo(Math.sqrt(3) * 6, 1);
    }
  });

  it('builds a stable key', () => {
    expect(cellKey({ q: -3, r: 8 })).toBe('-3,8');
  });

  describe('cellsOfPolygon', () => {
    it('covers a polygon with cells whose centers are inside, about its area', () => {
      const cells = cellsOfPolygon(ORIGIN, square(200));
      const area = cells.length * HEX_AREA_SQUARE_METERS;
      expect(area / (200 * 200)).toBeGreaterThan(0.95);
      expect(area / (200 * 200)).toBeLessThan(1.05);
    });

    it('lists no cell twice and none whose center is outside', () => {
      const cells = cellsOfPolygon(ORIGIN, square(60));
      expect(new Set(cells.map(cellKey)).size).toBe(cells.length);
      for (const cell of cells) {
        const [lng, lat] = hexCenter(ORIGIN, cell);
        expect(lng).toBeGreaterThanOrEqual(ORIGIN[0]);
        expect(lat).toBeGreaterThanOrEqual(ORIGIN[1]);
        expect(lng).toBeLessThan(at(60, 0)[0]);
        expect(lat).toBeLessThan(at(0, 60)[1]);
      }
    });

    it('gives the same cells for the same origin and a polygon edited at the edge', () => {
      const before = new Set(cellsOfPolygon(ORIGIN, square(60)).map(cellKey));
      const after = new Set(cellsOfPolygon(ORIGIN, square(80)).map(cellKey));
      for (const key of before) expect(after.has(key)).toBe(true);
    });

    it('returns nothing for a polygon smaller than a cell between centers', () => {
      expect(cellsOfPolygon(at(1000, 1000), square(1))).toEqual([]);
    });
  });

  describe('cellsAlongPath', () => {
    it('covers every cell a straight walk passes through', () => {
      const path = [at(0, 0), at(100, 0)];
      const keys = new Set(cellsAlongPath(ORIGIN, path).map(cellKey));
      for (let x = 0; x <= 100; x += 0.5) expect(keys.has(cellKey(hexOfPoint(ORIGIN, at(x, 0))))).toBe(true);
    });

    it('adds the neighbours within 6 m of the path and no cell farther', () => {
      const cells = cellsAlongPath(ORIGIN, [at(0, 3), at(100, 3)]);
      const rows = new Set(cells.map((c) => c.r));
      // Rows are 6 m apart: the walk 3 m above row 0 reaches row 0 and row 1 (both 3 m away), not row -1 or 2.
      expect(rows).toEqual(new Set([0, 1]));
      for (const cell of cells) {
        const [lng, lat] = hexCenter(ORIGIN, cell);
        expect(Math.abs((lat - ORIGIN[1]) * M_LAT - 3)).toBeLessThanOrEqual(6 + 1e-6);
        expect((lng - ORIGIN[0]) * M_LNG).toBeGreaterThan(-6 - 1e-6);
        expect((lng - ORIGIN[0]) * M_LNG).toBeLessThan(106);
      }
    });

    it('lists no cell twice across a bending path', () => {
      const cells = cellsAlongPath(ORIGIN, [at(0, 0), at(30, 0), at(30, 30), at(0, 30), at(0, 1)]);
      expect(new Set(cells.map(cellKey)).size).toBe(cells.length);
    });

    it('covers the cells around a single point and nothing for no points', () => {
      expect(cellsAlongPath(ORIGIN, [ORIGIN]).length).toBeGreaterThan(0);
      expect(cellsAlongPath(ORIGIN, [])).toEqual([]);
    });
  });

  it('limits the grid of a polygon to a box, for the visible area of the map', () => {
    const square: Polygon = {
      type: 'Polygon',
      coordinates: [
        [
          [ORIGIN[0], ORIGIN[1]],
          [ORIGIN[0] + 200 / M_LNG, ORIGIN[1]],
          [ORIGIN[0] + 200 / M_LNG, ORIGIN[1] + 200 / M_LAT],
          [ORIGIN[0], ORIGIN[1] + 200 / M_LAT],
          [ORIGIN[0], ORIGIN[1]],
        ],
      ],
    };
    const all = cellsOfPolygon(ORIGIN, square);
    const box = { west: ORIGIN[0], south: ORIGIN[1], east: ORIGIN[0] + 50 / M_LNG, north: ORIGIN[1] + 50 / M_LAT };
    const part = cellsOfPolygon(ORIGIN, square, box);
    const keys = new Set(all.map(cellKey));
    expect(part.length).toBeGreaterThan(0);
    expect(part.length).toBeLessThan(all.length / 10);
    expect(part.every((c) => keys.has(cellKey(c)))).toBe(true);
    expect(cellsOfPolygon(ORIGIN, square, { west: 0, south: 0, east: 1, north: 1 })).toEqual([]);
  });

  it('puts each cell in the coarse cell its center falls in', () => {
    const cell = { q: 7, r: -3 };
    const coarse = coarseCell(cell);
    const big = HEX_CIRCUMRADIUS_METERS * HEX_COARSE_FACTOR;
    expect(distanceMeters(hexCenter(ORIGIN, cell), hexCenter(ORIGIN, coarse, big))).toBeLessThanOrEqual(big + 1e-6);
    expect(coarseCell({ q: 0, r: 0 })).toEqual({ q: 0, r: 0 });
  });
});
