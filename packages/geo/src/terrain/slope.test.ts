import { describe, expect, it } from 'vitest';
import { slopeGrid } from './slope';

const METERS_PER_DEGREE = (6_371_008.8 * Math.PI) / 180;
const PIXEL = 1 / 3600; // one arc second, the Copernicus DEM spacing

function plane(width: number, height: number, at: (x: number, y: number) => number): Float32Array {
  const values = new Float32Array(width * height);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) values[y * width + x] = at(x, y);
  return values;
}

describe('slopeGrid', () => {
  it('is zero on flat ground', () => {
    const grid = slopeGrid({
      values: plane(5, 5, () => 100),
      width: 5,
      height: 5,
      topLat: 32,
      pixelX: PIXEL,
      pixelY: PIXEL,
    });
    expect(grid.width).toBe(3);
    expect(grid.height).toBe(3);
    expect([...grid.values].every((v) => v === 0)).toBe(true);
  });

  it('measures a plane rising north in degrees from the metric pixel size', () => {
    const pixelMeters = PIXEL * METERS_PER_DEGREE;
    // Rows go south as y grows, so elevation falls by one pixel of run per row: a 45 degree slope.
    const values = plane(5, 5, (_x, y) => 100 - y * pixelMeters);
    const grid = slopeGrid({ values, width: 5, height: 5, topLat: 32, pixelX: PIXEL, pixelY: PIXEL });
    for (const v of grid.values) expect(v).toBeCloseTo(45, 3);
  });

  it('accounts for pixels being narrower east to west away from the equator', () => {
    const pixelMeters = PIXEL * METERS_PER_DEGREE * Math.cos((32 * Math.PI) / 180);
    const values = plane(5, 5, (x) => 100 + x * pixelMeters);
    const grid = slopeGrid({ values, width: 5, height: 5, topLat: 32, pixelX: PIXEL, pixelY: PIXEL });
    expect(grid.values[4]).toBeCloseTo(45, 1);
  });

  it('gives no slope where the center has no data, and bridges holes in the neighbours', () => {
    const values = plane(3, 3, () => 10);
    values[0] = Number.NaN;
    expect(slopeGrid({ values, width: 3, height: 3, topLat: 32, pixelX: PIXEL, pixelY: PIXEL }).values[0]).toBe(0);
    values[4] = Number.NaN;
    expect(
      Number.isNaN(slopeGrid({ values, width: 3, height: 3, topLat: 32, pixelX: PIXEL, pixelY: PIXEL }).values[0]),
    ).toBe(true);
  });
});
