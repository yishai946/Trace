import { describe, expect, it } from 'vitest';
import type { LandCover } from '../terrain';
import { IMPASSABLE_SLOPE_DEGREES, scanMinutesOf, slopeEffort } from './scanCost';

describe('slopeEffort', () => {
  it('is 1 on flat ground and 3 at the impassable slope, rising in between', () => {
    expect(slopeEffort(null)).toBe(1);
    expect(slopeEffort(8)).toBe(1);
    expect(slopeEffort(27.5)).toBeCloseTo(2);
    expect(slopeEffort(IMPASSABLE_SLOPE_DEGREES)).toBe(3);
  });
});

describe('scanMinutesOf', () => {
  const grass: LandCover = 'grass';
  const base = { areaSquareMeters: 100_000, landCover: grass, slopeMeanDeg: null };

  it('takes longer for denser cover and for a steeper slope', () => {
    const open = scanMinutesOf(base);
    const dense = scanMinutesOf({ ...base, landCover: 'shrub' satisfies LandCover });
    const steep = scanMinutesOf({ ...base, slopeMeanDeg: 30 });
    expect(open).not.toBeNull();
    expect(dense ?? 0).toBeGreaterThan(open ?? Infinity);
    expect(steep ?? 0).toBeGreaterThan(open ?? Infinity);
  });

  it('is null for water and for ground too steep to walk', () => {
    expect(scanMinutesOf({ ...base, landCover: 'water' satisfies LandCover })).toBeNull();
    expect(scanMinutesOf({ ...base, slopeMeanDeg: 50 })).toBeNull();
  });
});
