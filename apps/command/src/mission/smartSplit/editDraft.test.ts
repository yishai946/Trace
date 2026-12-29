import { areaSquareMeters, type LngLatPolygon } from '@trace/geo';
import type { AreaSplitArea } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { mergeAreas, reshapeArea } from './editDraft';

// Sizes are powers of two so that edges that should meet are exactly equal.
const SIDE = 0.0078125;
const box = (west: number, width = SIDE, height = SIDE): LngLatPolygon => ({
  type: 'Polygon',
  coordinates: [
    [
      [west, 31],
      [west + width, 31],
      [west + width, 31 + height],
      [west, 31 + height],
      [west, 31],
    ],
  ],
});
const square = (west: number) => box(west);
const at = (n: number) => 35 + n * SIDE;

const area = (priority: number, west: number): AreaSplitArea => ({
  priority,
  polygon: square(west),
  squareKm: areaSquareMeters(square(west)) / 1_000_000,
  poa: 0.1,
  minutes: 100,
  bearingDegrees: 0,
  distanceMeters: 1000,
  steepShare: 0,
  unmappedShare: 0,
  oversized: false,
});

describe('mergeAreas', () => {
  it('joins any number of touching areas into one and adds up what they hold', () => {
    const areas = [area(1, at(0)), area(2, at(1)), area(3, at(2)), area(4, 36)];
    const merged = mergeAreas(areas, [1, 2, 3]);
    expect(merged?.map((a) => a.priority)).toEqual([1, 4]);
    expect(merged?.[0]?.poa).toBeCloseTo(0.3);
    expect(merged?.[0]?.minutes).toBe(300);
  });

  it('joins nothing when one of the areas is apart, or fewer than two are chosen', () => {
    const areas = [area(1, at(0)), area(2, at(1)), area(3, 36)];
    expect(mergeAreas(areas, [1, 2, 3])).toBeNull();
    expect(mergeAreas(areas, [1])).toBeNull();
  });
});

describe('reshapeArea', () => {
  it('lets the neighbour give way where the moved border grew into it', () => {
    const areas = [area(1, at(0)), area(2, at(1))];
    const grown = box(at(0), SIDE * 1.5);
    const [first, second] = reshapeArea(areas, 1, grown, []);
    expect(first?.squareKm).toBeGreaterThan(areas[0]?.squareKm ?? 0);
    expect(second?.squareKm).toBeLessThan(areas[1]?.squareKm ?? 0);
    expect((first?.squareKm ?? 0) + (second?.squareKm ?? 0)).toBeCloseTo((areas[0]?.squareKm ?? 0) * 2, 0);
  });

  it('keeps the area out of ground an existing area holds, and drops a neighbour nothing is left of', () => {
    const areas = [area(1, at(0)), area(2, at(1))];
    const wide = box(at(0), SIDE * 3);
    const [first] = reshapeArea(areas, 1, wide, [square(at(2))]);
    expect(first?.squareKm).toBeCloseTo((areaSquareMeters(wide) / 1_000_000) * (2 / 3), 2);
    expect(reshapeArea(areas, 1, wide, [])).toHaveLength(1);
  });
});
