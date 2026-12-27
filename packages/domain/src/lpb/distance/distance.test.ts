import { describe, expect, it } from 'vitest';
import { LPB_CATEGORIES, lpbDistanceTables } from '../index';
import {
  ISRAEL_FIT_OF,
  isComplete,
  LpbNoDataError,
  distanceDensity,
  distanceModel,
  ringProbability,
  selectDistanceTable,
} from './index';

const PERCENTILES = [
  ['p25', 0.25],
  ['p50', 0.5],
  ['p75', 0.75],
  ['p95', 0.95],
] as const;

const complete = LPB_CATEGORIES.flatMap((category) =>
  lpbDistanceTables(category.id)
    .filter(isComplete)
    .map((table) => ({ category: category.id, table })),
);

function scope(table: { subgroup: string | null; climate: string | null; terrain: string | null }) {
  return { subgroup: table.subgroup, climate: table.climate, terrain: table.terrain };
}

describe('distance model', () => {
  it('has tables to test', () => {
    expect(complete.length).toBeGreaterThan(50);
  });

  it('gives back the published percentiles exactly, for every table that has them', () => {
    for (const { category, table } of complete) {
      const model = distanceModel(category, scope(table));
      for (const [key, share] of PERCENTILES) {
        const meters = (table[key] ?? 0) * 1000;
        expect(model.cdf(meters), `${category} ${table.climate} ${table.terrain} ${key}`).toBeCloseTo(share, 9);
      }
    }
  });

  it('is zero at the start, rises without a step, and reaches the map edge with the 95% plus the tail', () => {
    for (const { category, table } of complete) {
      const model = distanceModel(category, scope(table));
      expect(model.cdf(0)).toBe(0);
      let previous = 0;
      let worstStep = 0;
      let wentDown = false;
      const steps = 2000;
      const first = (table.p25 ?? 1) * 1000 * 1e-4;
      for (let i = 0; i <= steps; i++) {
        const value = model.cdf(first * (model.maxMeters / first) ** (i / steps));
        if (value < previous) wentDown = true;
        worstStep = Math.max(worstStep, value - previous);
        previous = value;
      }
      expect(wentDown).toBe(false);
      expect(worstStep).toBeLessThan(0.05);
      expect(model.cdf(model.maxMeters)).toBeGreaterThan(0.95);
      expect(model.cdf(model.maxMeters)).toBeLessThanOrEqual(1);
      expect(model.rowProbability).toBeCloseTo(1 - model.cdf(model.maxMeters), 12);
      expect(model.cdf(model.maxMeters * 5)).toBe(model.cdf(model.maxMeters));
    }
  });

  it('puts the map edge at the 95% radius plus 20%', () => {
    const model = distanceModel('hiker', { climate: 'temperate', terrain: 'mountain' });
    expect(model.maxMeters).toBeCloseTo(18_300 * 1.2, 6);
  });

  it('has a density that is the slope of the CDF and continuous at the 95% radius', () => {
    const model = distanceModel('hiker', { climate: 'temperate', terrain: 'mountain' });
    for (const meters of [200, 1100, 2000, 3100, 5800, 12_000, 18_300, 20_000]) {
      const h = meters * 1e-5;
      const slope = (model.cdf(meters + h) - model.cdf(meters - h)) / (2 * h);
      expect(model.density(meters)).toBeCloseTo(slope, 7);
    }
    const before = model.density(18_300 - 1e-3);
    const after = model.density(18_300 + 1e-3);
    expect(Math.abs(after - before) / before).toBeLessThan(1e-3);
    expect(model.density(model.maxMeters + 1)).toBe(0);
    expect(model.density(-5)).toBe(0);
  });

  it('gives the probability of a ring as a difference of the CDF, in either order', () => {
    const scopeOfHiker = { climate: 'temperate', terrain: 'mountain' };
    expect(ringProbability('hiker', scopeOfHiker, 1100, 3100)).toBeCloseTo(0.25, 9);
    expect(ringProbability('hiker', scopeOfHiker, 3100, 1100)).toBeCloseTo(0.25, 9);
    expect(ringProbability('hiker', scopeOfHiker, 0, 18_300)).toBeCloseTo(0.95, 9);
  });

  it('spreads a ring over its area so far cells do not get an inflated weight', () => {
    const model = distanceModel('hiker', { climate: 'temperate', terrain: 'mountain' });
    const r1 = 2000;
    const r2 = 2100;
    const ringArea = Math.PI * (r2 ** 2 - r1 ** 2);
    const perArea = model.areaDensity(2050);
    expect(perArea * ringArea).toBeCloseTo(model.ringProbability(r1, r2), 4);
  });

  it('answers a density by category, ground and meters', () => {
    const where = { climate: 'temperate', terrain: 'mountain' };
    expect(distanceDensity('hiker', where, 3100)).toBe(distanceModel('hiker', where).density(3100));
  });

  it('fails clearly when there is no data and does not pick a default', () => {
    expect(() => distanceModel('nobody', {})).toThrow(LpbNoDataError);
    expect(() => distanceModel('hiker', { climate: 'urban' })).toThrow(LpbNoDataError);
    expect(() => distanceModel('hiker', { climate: 'arctic' })).toThrow(LpbNoDataError);
    expect(() => distanceModel('hiker', {})).toThrow(/more than one/);
  });
});

describe('public entry', () => {
  it('is reachable from the package index', async () => {
    const domain = await import('../../index');
    expect(typeof domain.distanceModel).toBe('function');
    expect(typeof domain.lpbDistanceTables).toBe('function');
  });
});

describe('selectDistanceTable', () => {
  it("prefers the table of the commander's terrain type", () => {
    expect(selectDistanceTable('hiker', 'dry-flat')?.table).toMatchObject({
      climate: 'dry',
      terrain: 'flat',
      p95: 13.1,
    });
    expect(selectDistanceTable('hiker', 'temperate-mountain')?.table).toMatchObject({
      climate: 'temperate',
      terrain: 'mountain',
    });
  });

  it('falls back to the temperate table of the same terrain, then to the first complete one', () => {
    expect(selectDistanceTable('hiker', 'urban')?.table.climate).toBe('temperate');
    expect(selectDistanceTable('hiker', null)?.table.climate).toBe('temperate');
  });

  it('gives a selector that picks exactly that table, and null when the book has no complete table', () => {
    const picked = selectDistanceTable('hiker', 'dry-mountain');
    expect(picked && distanceModel('hiker', picked.selector).maxMeters).toBeCloseTo(19_300 * 1.2, 6);
    expect(selectDistanceTable('abduction', null)).toBeNull();
    expect(selectDistanceTable('nobody', null)).toBeNull();
  });
});

describe('categories whose book table prints miles and km together', () => {
  it('finds the autistic tables, urban and temperate', () => {
    expect(selectDistanceTable('autistic', 'urban')).toMatchObject({
      selection: 'exact',
      table: { climate: 'urban', p25: 0.3, p50: 1, p75: 3.8, p95: 8 },
    });
    expect(selectDistanceTable('autistic', 'temperate-flat')?.table).toMatchObject({ climate: 'temperate', p95: 15.2 });
  });

  it('leaves without one only the categories whose book table is blank or missing', () => {
    const without = LPB_CATEGORIES.filter((category) => selectDistanceTable(category.id, null) === null).map(
      (category) => category.id,
    );
    expect(without).toEqual(['abduction', 'aircraft', 'caver', 'snowshoer', 'urban-entrapment']);
  });
});

describe('distance model tuning', () => {
  const where = { climate: 'temperate', terrain: 'mountain' };

  it('reaches as far past the 95% radius as the margin says, and keeps the book points', () => {
    const base = distanceModel('hiker', where);
    const wide = distanceModel('hiker', where, { reachMargin: 0.4 });
    expect(wide.maxMeters / base.maxMeters).toBeCloseTo(1.4 / 1.2, 9);
    expect(wide.cdf(18_300)).toBeCloseTo(0.95, 9);
    expect(distanceModel('hiker', where, {}).maxMeters).toBe(base.maxMeters);
  });
});

describe('how the selected table relates to the commander ground', () => {
  it('is exact for the table of the named ground, replaced for another, and default when none was named', () => {
    expect(selectDistanceTable('hiker', 'dry-mountain')).toMatchObject({
      selection: 'exact',
      requested: { climate: 'dry', terrain: 'mountain' },
    });
    expect(selectDistanceTable('hiker', 'urban')).toMatchObject({
      selection: 'replaced',
      requested: { climate: 'urban', terrain: null },
    });
    expect(selectDistanceTable('hiker', null)).toMatchObject({ selection: 'default', requested: null });
  });

  it('rates the fit to Israel by that relation', () => {
    expect(ISRAEL_FIT_OF).toEqual({ exact: 'strong', default: 'medium', replaced: 'weak' });
  });
});
