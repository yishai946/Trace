import { describe, expect, it } from 'vitest';
import { wayToPolygon } from '.';
import type { Polygon } from '../types';

// About 950 m by 1,110 m.
const square: Polygon = {
  type: 'Polygon',
  coordinates: [
    [
      [35.1, 31.7],
      [35.11, 31.7],
      [35.11, 31.71],
      [35.1, 31.71],
      [35.1, 31.7],
    ],
  ],
};

describe('wayToPolygon', () => {
  it('points east to the border from the west side', () => {
    const way = wayToPolygon([35.0995, 31.705], square);
    expect(way?.distanceMeters).toBeGreaterThan(45);
    expect(way?.distanceMeters).toBeLessThan(50);
    expect(way?.bearingDegrees).toBeGreaterThan(85);
    expect(way?.bearingDegrees).toBeLessThan(95);
    expect(way?.point[0]).toBeCloseTo(35.1, 4);
    expect(way?.point[1]).toBeCloseTo(31.705, 4);
  });

  it('points to the corner when that is nearest', () => {
    const way = wayToPolygon([35.111, 31.711], square);
    expect(way?.point[0]).toBeCloseTo(35.11, 4);
    expect(way?.point[1]).toBeCloseTo(31.71, 4);
    expect(way?.bearingDegrees).toBeGreaterThan(200);
    expect(way?.bearingDegrees).toBeLessThan(240);
  });

  it('is nothing from inside', () => {
    expect(wayToPolygon([35.105, 31.705], square)).toBeNull();
  });
});
