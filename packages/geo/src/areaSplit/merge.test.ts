import { describe, expect, it } from 'vitest';
import type { LngLatPolygon } from '../simplify';
import { areaSquareMeters } from '../geometry';
import { mergePolygons } from './merge';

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

describe('mergePolygons', () => {
  it('joins two areas that share an edge into one with both areas', () => {
    const [a, b] = [square(35, 31), square(35.01, 31)];
    const merged = mergePolygons(a, b);
    expect(merged?.type).toBe('Polygon');
    expect(areaSquareMeters(merged ?? a)).toBeCloseTo(areaSquareMeters(a) + areaSquareMeters(b), -2);
  });

  it('gives nothing for areas that do not touch', () => {
    expect(mergePolygons(square(35, 31), square(35.05, 31))).toBeNull();
  });
});
