import { describe, expect, it } from 'vitest';
import { hexCenter, type HexCell, type LngLat } from '@trace/geo';
import { locate, type MapCell, type MapGeometry } from './evaluate.metrics';

const origin: LngLat = [35, 32];
const geometry: MapGeometry = { origin, cellSizeMeters: 100, cellAreaSquareMeters: 100_000 };
const cell = (q: number, r: number): HexCell => ({ q, r });
const map = (ps: number[]): MapCell[] => ps.map((p, index) => ({ cell: cell(index, 0), p }));
const centerOf = (index: number): LngLat => hexCenter(origin, cell(index, 0), 100);

describe('locate', () => {
  it('ranks the cell by the probability and area in front of it', () => {
    const cells = map([0.5, 0.3, 0.15, 0.05]);
    const second = locate(cells, geometry, centerOf(1));
    expect(second.inRange).toBe(true);
    expect(second.percentile).toBeCloseTo(0.375);
    expect(second.massAbove).toBeCloseTo(0.5);
    expect(second.areaKm2).toBeCloseTo(0.15);
    expect(second.level).toBe(0.75);
    expect(locate(cells, geometry, centerOf(0)).level).toBe(0.25);
  });

  it('counts tied cells as half', () => {
    const tied = locate(map([0.25, 0.25, 0.25, 0.25]), geometry, centerOf(2));
    expect(tied.percentile).toBeCloseTo(0.5);
    expect(tied.areaKm2).toBeCloseTo(0.2);
  });

  it('gives no level to a cell beyond the 95% area', () => {
    expect(locate(map([0.6, 0.38, 0.02]), geometry, centerOf(2)).level).toBeNull();
  });

  it('says out of range for a point the map does not hold', () => {
    const far = locate(map([0.5, 0.5]), geometry, centerOf(9));
    expect(far).toEqual({ inRange: false, percentile: null, areaKm2: null, massAbove: null, level: null });
  });

  it('takes the best cell within the tolerance', () => {
    const cells = map([0.7, 0.2, 0.1]);
    const near = locate(cells, geometry, centerOf(2), 400);
    expect(near.level).toBe(0.25);
    expect(locate(cells, geometry, centerOf(2), 1).level).toBe(0.95);
  });
});
