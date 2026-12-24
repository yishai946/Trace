import { describe, expect, it } from 'vitest';
import type { Polygon } from '../types';
import { labelPoint } from '.';

const polygon = (...rings: [number, number][][]): Polygon => ({ type: 'Polygon', coordinates: rings });
const square: [number, number][] = [
  [0, 0],
  [10, 0],
  [10, 10],
  [0, 10],
  [0, 0],
];

describe('labelPoint', () => {
  it('is the middle of the frame when that is inside the polygon', () => {
    expect(labelPoint(polygon(square))).toEqual([5, 5]);
  });

  it('moves along the middle line into the widest part of a polygon that misses its middle', () => {
    const u = polygon([
      [0, 0],
      [10, 0],
      [10, 10],
      [6, 10],
      [6, 2],
      [2, 2],
      [2, 10],
      [0, 10],
      [0, 0],
    ]);
    expect(labelPoint(u)).toEqual([8, 5]);
  });

  it('keeps out of a hole in the middle', () => {
    const hole: [number, number][] = [
      [2, 4],
      [7, 4],
      [7, 6],
      [2, 6],
      [2, 4],
    ];
    expect(labelPoint(polygon(square, hole))).toEqual([8.5, 5]);
  });
});
