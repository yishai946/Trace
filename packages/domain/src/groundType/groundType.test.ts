import { describe, expect, it } from 'vitest';
import { GROUND_SAMPLE_RADII_M, groundReason, groundSamplePoints, inferGroundType, type GroundSample } from '.';

const sample = (elevationM: number | null, slopeDeg: number | null, landCover: string | null): GroundSample => ({
  elevationM,
  slopeDeg,
  landCover,
});
const many = (make: (i: number) => GroundSample, count = 25) => Array.from({ length: count }, (_, i) => make(i));

const JERUSALEM_HILLS = [35.13, 31.78] as const;
const TEL_AVIV = [34.78, 32.08] as const;
const NEGEV = [34.8, 30.6] as const;
const ARAD = [35.2, 31.26] as const;

describe('groundSamplePoints', () => {
  it('is the point and eight points at each radius, about the right distance away', () => {
    const points = groundSamplePoints(JERUSALEM_HILLS);
    expect(points).toHaveLength(1 + 8 * GROUND_SAMPLE_RADII_M.length);
    expect(points[0]).toEqual(JERUSALEM_HILLS);
    const [lng, lat] = points[1] ?? [0, 0];
    expect(Math.abs(lat - 31.78) * 111_320).toBeCloseTo(500, -1);
    expect(lng).toBe(JERUSALEM_HILLS[0]);
  });
});

describe('inferGroundType', () => {
  it('is temperate mountain in the Jerusalem hills', () => {
    const ground = inferGroundType(
      JERUSALEM_HILLS,
      many((i) => sample(600 + i * 20, 14, 'tree')),
    );
    expect(ground).toMatchObject({ type: 'temperate-mountain', climate: 'temperate', inTransitionZone: false });
  });
  it('is temperate flat on the coastal plain, and urban in a city', () => {
    expect(
      inferGroundType(
        TEL_AVIV,
        many(() => sample(20, 1, 'crop')),
      )?.type,
    ).toBe('temperate-flat');
    expect(
      inferGroundType(
        TEL_AVIV,
        many(() => sample(20, 1, 'built')),
      )?.type,
    ).toBe('urban');
  });
  it('is dry flat in the Negev plain and dry mountain in a steep dry place', () => {
    expect(
      inferGroundType(
        NEGEV,
        many(() => sample(400, 2, 'bare')),
      )?.type,
    ).toBe('dry-flat');
    expect(
      inferGroundType(
        NEGEV,
        many((i) => sample(400 + i * 12, 3, 'bare')),
      )?.type,
    ).toBe('dry-mountain');
    expect(
      inferGroundType(
        NEGEV,
        many(() => sample(400, 18, 'bare')),
      )?.type,
    ).toBe('dry-mountain');
  });
  it('counts the transition zone as temperate and says so', () => {
    const ground = inferGroundType(
      ARAD,
      many(() => sample(600, 2, 'shrub')),
    );
    expect(ground).toMatchObject({ type: 'temperate-flat', inTransitionZone: true });
    expect(
      groundReason(
        ground ??
          (() => {
            throw new Error('no ground');
          })(),
      ),
    ).toContain('אזור המעבר');
  });
  it('says nothing when the terrain has too little data', () => {
    expect(inferGroundType(NEGEV, [])).toBeNull();
    expect(
      inferGroundType(
        NEGEV,
        many((i) => sample(i < 20 ? null : 400, 2, 'bare')),
      ),
    ).toBeNull();
  });
  it('explains an urban and a mountain ground', () => {
    const urban = inferGroundType(
      TEL_AVIV,
      many(() => sample(20, 1, 'built')),
    );
    expect(urban && groundReason(urban)).toBe('עירוני (100% מהסביבה בנויה)');
    const hills = inferGroundType(
      JERUSALEM_HILLS,
      many((i) => sample(600 + i * 20, 14, 'tree')),
    );
    expect(hills && groundReason(hills)).toContain('הפרש גובה 480 מ׳');
  });
});
