import { describe, expect, it } from 'vitest';
import type { LngLatPolygon } from '../simplify';
import type { LngLat } from '../types';
import { cellsInside } from './index';

const square: LngLatPolygon = {
  type: 'Polygon',
  coordinates: [
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
      [0, 0],
    ],
  ],
};

describe('cellsInside', () => {
  it('keeps only the cells whose center is in the polygon', () => {
    const cells: { point: LngLat }[] = [{ point: [0.5, 0.5] }, { point: [2, 2] }];
    expect(cellsInside(square, cells)).toEqual([{ point: [0.5, 0.5] }]);
  });
});
