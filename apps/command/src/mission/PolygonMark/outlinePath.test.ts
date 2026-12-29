import { describe, expect, it } from 'vitest';
import { outlinePath } from './outlinePath';

const rectangle = (width: number, height: number) => ({
  type: 'Polygon' as const,
  coordinates: [
    [
      [35, 0],
      [35 + width, 0],
      [35 + width, height],
      [35, height],
      [35, 0],
    ] as [number, number][],
  ],
});

describe('outlinePath', () => {
  it('fills the box along the longer side, centres the shorter one and puts north up', () => {
    expect(outlinePath(rectangle(0.02, 0.01))).toBe('M2.0 17.0L22.0 17.0L22.0 7.0L2.0 7.0L2.0 17.0Z');
  });

  it('draws every ring, so a hole shows', () => {
    const coordinates = [...rectangle(0.02, 0.02).coordinates, ...rectangle(0.01, 0.01).coordinates];
    expect(outlinePath({ type: 'Polygon', coordinates }).match(/M/g)).toHaveLength(2);
  });
});
