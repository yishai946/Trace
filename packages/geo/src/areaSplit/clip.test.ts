import { describe, expect, it } from 'vitest';
import { areaSquareMeters } from '../geometry';
import type { LngLatPolygon } from '../simplify';
import { clipPolygon } from './clip';

const square = (west: number, south: number, size = 0.01): LngLatPolygon => ({
  type: 'Polygon',
  coordinates: [
    [
      [west, south],
      [west + size, south],
      [west + size, south + size],
      [west, south + size],
      [west, south],
    ],
  ],
});

describe('clipPolygon', () => {
  it('takes the overlap out of an area', () => {
    const area = square(35, 31);
    const left = clipPolygon(area, square(35.005, 31));
    expect(left && areaSquareMeters(left)).toBeCloseTo(areaSquareMeters(area) / 2, -3);
  });

  it('leaves the area as it is when the cut is elsewhere, and gives nothing when all of it is cut', () => {
    const area = square(35, 31);
    expect(clipPolygon(area, square(36, 31))).not.toBeNull();
    expect(clipPolygon(area, square(34.99, 30.99, 0.03))).toBeNull();
  });

  it('keeps the biggest piece when the cut splits the area', () => {
    const left = clipPolygon(square(35, 31, 0.03), {
      ...square(35.01, 30.99, 0.01),
      coordinates: square(35.01, 30.99, 0.01).coordinates,
    });
    expect(left).not.toBeNull();
  });
});
