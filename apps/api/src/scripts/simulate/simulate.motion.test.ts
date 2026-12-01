import { isInsidePolygon, type LngLat } from '@trace/geo';
import { describe, expect, it } from 'vitest';
import { triangle } from './fixtures';
import { stepInside, stepOutside } from './simulate.motion';

describe('simulator motion', () => {
  it('walks inside a polygon that does not fill its bounds', () => {
    let position: LngLat | null = null;
    for (let i = 0; i < 200; i++) {
      position = stepInside(position, triangle);
      expect(isInsidePolygon(position, triangle)).toBe(true);
    }
  });

  it('leaves the polygon', () => {
    expect(isInsidePolygon(stepOutside(0, triangle), triangle)).toBe(false);
  });
});
