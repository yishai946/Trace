import { describe, expect, it } from 'vitest';
import { keepHoles } from '.';

const square = (n: number): [number, number][] => [
  [0, 0],
  [n, 0],
  [n, n],
  [0, n],
  [0, 0],
];

describe('keepHoles', () => {
  it('takes the new outer border and the holes the area had', () => {
    const original = { type: 'Polygon' as const, coordinates: [square(10), square(2)] };
    const moved = { type: 'Polygon' as const, coordinates: [square(12)] };
    expect(keepHoles(moved, original).coordinates).toEqual([square(12), square(2)]);
  });

  it('leaves an area without holes as the editor reported it', () => {
    const original = { type: 'Polygon' as const, coordinates: [square(10)] };
    const moved = { type: 'Polygon' as const, coordinates: [square(12)] };
    expect(keepHoles(moved, original).coordinates).toEqual([square(12)]);
  });
});
