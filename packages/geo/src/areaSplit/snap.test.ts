import { describe, expect, it } from 'vitest';
import { areaSquareMeters } from '../geometry';
import type { LngLat } from '../types';
import type { LngLatPolygon } from '../simplify';
import { snapAreas, snapToLines } from './snap';

const box = (west: number, east: number): LngLatPolygon => ({
  type: 'Polygon',
  coordinates: [
    [
      [west, 31],
      [east, 31],
      [east, 31.01],
      [west, 31.01],
      [west, 31],
    ],
  ],
});

/** A road 30 m east of the box edge at 35.01 (0.0003 deg of longitude is about 29 m at this latitude). */
const ROAD: LngLat[] = [
  [35.0103, 30.99],
  [35.0103, 31.02],
];
const OPTIONS = { tolerance: 60, step: 30 };

describe('snapToLines', () => {
  it('moves the border that runs beside a road onto it', () => {
    const snapped = snapToLines(box(35, 35.01), [ROAD], OPTIONS);
    const east = snapped.coordinates[0]?.filter((p) => Math.abs((p[0] ?? 0) - 35.0103) < 1e-7) ?? [];
    expect(east.length).toBeGreaterThan(3);
    expect(areaSquareMeters(snapped)).toBeGreaterThan(areaSquareMeters(box(35, 35.01)));
  });

  it('leaves an area alone when no road is near, or there is no road', () => {
    const area = box(35, 35.01);
    expect(snapToLines(area, [], OPTIONS)).toBe(area);
    expect(
      snapToLines(
        area,
        [
          [
            [36, 31],
            [36, 32],
          ],
        ],
        OPTIONS,
      ).coordinates,
    ).toEqual(area.coordinates);
  });
});

describe('snapAreas', () => {
  it('keeps a snapped area out of what an earlier area and an existing area hold', () => {
    const [first, second] = snapAreas([box(35, 35.01), box(35.01, 35.02)], [ROAD], [], OPTIONS);
    expect(first && second).toBeTruthy();
    // Both sides snap to the road, so the second area gives way instead of overlapping the first.
    const overlap = (first ? areaSquareMeters(first) : 0) + (second ? areaSquareMeters(second) : 0);
    expect(overlap).toBeLessThanOrEqual(areaSquareMeters(box(35, 35.02)) * 1.02);
    const [held] = snapAreas([box(35, 35.01)], [], [box(35.005, 35.02)], OPTIONS);
    expect(held && areaSquareMeters(held)).toBeLessThan(areaSquareMeters(box(35, 35.01)));
  });
});
