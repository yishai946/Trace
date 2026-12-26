import { describe, expect, it } from 'vitest';
import { LAND_COVER_CODES } from '../terrain';
import type { LandCover } from '../terrain';
import {
  NIGHT_SWEEP_WIDTH_FACTOR,
  SWEEP_WIDTH_DEFAULTS,
  coverageOf,
  cumulativeProbabilityOfDetection,
  probabilityOfDetection,
  sweepWidthMeters,
} from './index';

const COVERS = Object.keys(LAND_COVER_CODES) as LandCover[];

describe('SWEEP_WIDTH_DEFAULTS', () => {
  it('has a source for every land cover', () => {
    for (const cover of COVERS) {
      const entry = SWEEP_WIDTH_DEFAULTS[cover];
      expect(entry.meters).toBeGreaterThanOrEqual(0);
      expect(['published', 'estimate']).toContain(entry.origin);
      expect(entry.note.length).toBeGreaterThan(0);
    }
  });

  it('takes the forest value from the published experiment, marked as not yet checked against the paper', () => {
    expect(SWEEP_WIDTH_DEFAULTS.tree).toMatchObject({ meters: 64, origin: 'published', verified: false });
  });

  it('marks open ground and desert as our own estimate of 64 m', () => {
    expect(SWEEP_WIDTH_DEFAULTS.bare).toMatchObject({ meters: 64, origin: 'estimate' });
    expect(SWEEP_WIDTH_DEFAULTS.grass.origin).toBe('estimate');
  });

  it('never reports an estimate as verified', () => {
    for (const cover of COVERS) {
      if (SWEEP_WIDTH_DEFAULTS[cover].origin === 'estimate') expect(SWEEP_WIDTH_DEFAULTS[cover].verified).toBe(false);
    }
  });
});

describe('SWEEP_WIDTH_DEFAULTS immutability', () => {
  it('cannot be changed at runtime through a shared entry', () => {
    const entry: { meters: number } = SWEEP_WIDTH_DEFAULTS.grass;
    expect(() => {
      entry.meters = 1;
    }).toThrow();
    expect(SWEEP_WIDTH_DEFAULTS.crop.meters).toBe(64);
  });
});

describe('sweepWidthMeters', () => {
  it('returns the day value by default', () => {
    expect(sweepWidthMeters('tree')).toBe(64);
  });

  it('applies the night factor of the experiment (22 m / 64 m)', () => {
    expect(NIGHT_SWEEP_WIDTH_FACTOR).toBeCloseTo(22 / 64, 5);
    expect(sweepWidthMeters('tree', { night: true })).toBeCloseTo(22, 5);
  });

  it('uses the default for a cell with no land cover (no data)', () => {
    expect(sweepWidthMeters(null)).toBe(SWEEP_WIDTH_DEFAULTS.bare.meters);
  });

  it('is zero on water, where nobody walks a search track', () => {
    expect(sweepWidthMeters('water')).toBe(0);
  });
});

describe('coverageOf', () => {
  it('is sweep width times track length over area', () => {
    expect(coverageOf({ sweepWidthMeters: 64, trackLengthMeters: 1000, areaSquareMeters: 128_000 })).toBeCloseTo(
      0.5,
      10,
    );
  });

  it('is zero for an empty track, a zero width, or no area', () => {
    expect(coverageOf({ sweepWidthMeters: 64, trackLengthMeters: 0, areaSquareMeters: 1000 })).toBe(0);
    expect(coverageOf({ sweepWidthMeters: 0, trackLengthMeters: 500, areaSquareMeters: 1000 })).toBe(0);
    expect(coverageOf({ sweepWidthMeters: 64, trackLengthMeters: 500, areaSquareMeters: 0 })).toBe(0);
  });

  it('rejects negative inputs by treating them as zero', () => {
    expect(coverageOf({ sweepWidthMeters: 64, trackLengthMeters: -5, areaSquareMeters: 1000 })).toBe(0);
  });
});

describe('probabilityOfDetection', () => {
  it('is 1 - e^(-coverage)', () => {
    expect(probabilityOfDetection(0)).toBe(0);
    expect(probabilityOfDetection(1)).toBeCloseTo(1 - Math.exp(-1), 12);
    expect(probabilityOfDetection(0.5)).toBeCloseTo(0.3935, 4);
  });

  it('never reaches 1 and treats a negative or invalid coverage as 0', () => {
    expect(probabilityOfDetection(10)).toBeLessThan(1);
    expect(probabilityOfDetection(-2)).toBe(0);
    expect(probabilityOfDetection(Number.NaN)).toBe(0);
  });
});

describe('cumulativeProbabilityOfDetection', () => {
  it('is 0 for no searchers', () => {
    expect(cumulativeProbabilityOfDetection([])).toBe(0);
  });

  it('adds coverages, so two passes of 0.5 equal one pass of 1', () => {
    expect(cumulativeProbabilityOfDetection([0.5, 0.5])).toBeCloseTo(probabilityOfDetection(1), 12);
  });

  it('equals the chance of at least one searcher detecting, 1 - (1-p1)(1-p2)', () => {
    const p1 = probabilityOfDetection(0.3);
    const p2 = probabilityOfDetection(0.8);
    expect(cumulativeProbabilityOfDetection([0.3, 0.8])).toBeCloseTo(1 - (1 - p1) * (1 - p2), 12);
  });

  it('ignores invalid entries', () => {
    expect(cumulativeProbabilityOfDetection([0.5, -1, Number.NaN])).toBeCloseTo(probabilityOfDetection(0.5), 12);
  });
});
