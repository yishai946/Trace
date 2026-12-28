import { hexCenter, type LngLat, type LngLatPolygon } from '@trace/geo';
import { describe, expect, it } from 'vitest';
import { cellTouches } from './areaSplit.touch';

const ORIGIN: LngLat = [35.1, 31.8];
const SIZE = 300;
const around = ([lon, lat]: LngLat, d: number): LngLatPolygon => ({
  type: 'Polygon',
  coordinates: [
    [
      [lon - d, lat - d],
      [lon + d, lat - d],
      [lon + d, lat + d],
      [lon - d, lat + d],
      [lon - d, lat - d],
    ],
  ],
});

describe('cellTouches', () => {
  it('counts a wide cell that an area only overlaps at its edge', () => {
    const [lon, lat] = hexCenter(ORIGIN, { q: 3, r: 0 }, SIZE);
    const edge: LngLatPolygon = around([lon - 0.0028, lat], 0.0015);
    expect(cellTouches(edge, ORIGIN, { q: 3, r: 0 }, SIZE)).toBe(true);
  });

  it('counts an area that lies inside the cell', () => {
    const center = hexCenter(ORIGIN, { q: 3, r: 0 }, SIZE);
    expect(cellTouches(around(center, 0.0003), ORIGIN, { q: 3, r: 0 }, SIZE)).toBe(true);
  });

  it('leaves a cell that is clear of the area', () => {
    const far = hexCenter(ORIGIN, { q: 10, r: 0 }, SIZE);
    expect(cellTouches(around(far, 0.0003), ORIGIN, { q: 3, r: 0 }, SIZE)).toBe(false);
  });
});
