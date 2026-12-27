import { describe, expect, it } from 'vitest';
import { LPB_CATEGORIES, lpbDispersionTables, lpbGeneralDispersionTables } from '../index';
import { compassBearing, directionWeight, dispersionModel, selectDispersionTable, type DispersionModel } from './index';

function hikerModel(climate = 'temperate'): DispersionModel {
  const picked = selectDispersionTable('hiker', climate);
  return dispersionModel(picked.table);
}

describe('the book tables', () => {
  it('keeps the book numbers of the hiker', () => {
    const tables = lpbDispersionTables('hiker');
    expect(tables.find((t) => t.climate === 'temperate')).toMatchObject({ n: 134, p25: 2, p50: 23, p75: 64, p95: 132 });
    expect(tables.find((t) => t.climate === 'dry')).toMatchObject({ n: 28, p25: 20, p50: 47, p75: 124, p95: 175 });
  });

  it('has no table of its own for a category the book gives none (autistic)', () => {
    expect(lpbDispersionTables('autistic')).toEqual([]);
  });

  it('keeps the book general table of all subjects, page 81', () => {
    const general = lpbGeneralDispersionTables();
    expect(general.find((t) => t.climate === 'temperate')).toMatchObject({
      n: 519,
      p25: 2,
      p50: 30,
      p75: 76,
      p95: 140,
    });
    expect(general.find((t) => t.climate === 'dry')).toMatchObject({ n: 88, p25: 20, p50: 48, p75: 95, p95: 171 });
  });
});

describe('selectDispersionTable', () => {
  it('gives a category with no table of its own the general one of the climate, marked general', () => {
    expect(selectDispersionTable('autistic', 'dry')).toMatchObject({
      selection: 'general',
      table: { climate: 'dry', n: 88 },
    });
    expect(selectDispersionTable('autistic', 'temperate')).toMatchObject({ selection: 'general', table: { n: 519 } });
    expect(selectDispersionTable('autistic', 'urban')).toMatchObject({
      selection: 'general',
      table: { climate: 'temperate' },
    });
  });

  it('gives the general table only to categories without any table of their own', () => {
    const own = ['hiker', 'angler', 'aircraft', 'mountain-biker', 'climber'];
    for (const id of own) expect(selectDispersionTable(id, 'dry').selection).not.toBe('general');
    for (const category of LPB_CATEGORIES) {
      const hasOwn = lpbDispersionTables(category.id).length > 0;
      expect(selectDispersionTable(category.id, 'temperate').selection === 'general').toBe(!hasOwn);
    }
  });

  it('takes the table of the same climate', () => {
    expect(selectDispersionTable('hiker', 'dry')).toMatchObject({ selection: 'exact', table: { climate: 'dry' } });
  });

  it('replaces with the temperate table, and says so, when the climate has none', () => {
    expect(selectDispersionTable('angler', 'dry')).toMatchObject({
      selection: 'replaced',
      table: { climate: 'temperate' },
    });
  });

  it('uses the other climate when only that one has numbers (mountain biker, temperate blank)', () => {
    expect(selectDispersionTable('mountain-biker', 'temperate')).toMatchObject({
      selection: 'replaced',
      table: { climate: 'dry' },
    });
  });

  it('takes a table for every ground when the book does not split by climate (aircraft)', () => {
    expect(selectDispersionTable('aircraft', 'dry')).toMatchObject({ selection: 'exact' });
  });
});

describe('dispersionModel', () => {
  it('returns the four book points exactly and covers 0 to 180 degrees', () => {
    const model = hikerModel();
    expect(model.cdf(0)).toBe(0);
    for (const [degrees, share] of [
      [2, 0.25],
      [23, 0.5],
      [64, 0.75],
      [132, 0.95],
    ] as const) {
      expect(model.cdf(degrees)).toBeCloseTo(share, 9);
    }
    expect(model.cdf(180)).toBe(1);
  });

  it('survives zeros the book prints (despondent: 0, 0, 3, 30)', () => {
    const picked = selectDispersionTable('despondent', 'temperate');
    const model = dispersionModel(picked.table);
    let last = 0;
    for (let degrees = 0; degrees <= 180; degrees += 1) {
      const value = model.cdf(degrees);
      expect(value).toBeGreaterThanOrEqual(last);
      last = value;
    }
    expect(model.cdf(180)).toBe(1);
  });

  it('keeps a curve when the book prints points near 180 degrees', () => {
    const picked = selectDispersionTable('hiker', 'dry');
    const model = dispersionModel({ ...picked.table, p25: 170, p50: 175, p75: 179, p95: 179 });
    let last = 0;
    for (let degrees = 0; degrees <= 180; degrees += 0.5) {
      const value = model.cdf(degrees);
      expect(Number.isFinite(value)).toBe(true);
      expect(value).toBeGreaterThanOrEqual(last);
      last = value;
    }
  });

  it('trusts a column by how many cases it rests on', () => {
    expect(hikerModel().trust).toBeGreaterThan(0.8);
    const climber = selectDispersionTable('climber', 'dry');
    expect(dispersionModel(climber.table).trust).toBeLessThan(0.3);
  });
});

describe('directionWeight', () => {
  it('is above 1 in the direction of travel and below 1 behind it', () => {
    const model = hikerModel();
    expect(directionWeight(model, 0, 5)).toBeGreaterThan(2);
    expect(directionWeight(model, 170, 5)).toBeLessThan(0.5);
  });

  it('stays near 1 on average over the circle (the cap trims the peak, never inflates)', () => {
    const model = hikerModel();
    let sum = 0;
    const step = 1;
    for (let offset = 0.5; offset < 180; offset += step) sum += directionWeight(model, offset, 0.5) * step;
    expect(sum / 180).toBeGreaterThan(0.75);
    expect(sum / 180).toBeLessThanOrEqual(1);
  });

  it('is nearly flat for a column with few cases', () => {
    const climber = selectDispersionTable('climber', 'dry');
    // 25% of the cases lie within 5 degrees, so an even spread would put 5/180 of them there: the raw ratio is 9.
    const weight = directionWeight(dispersionModel(climber.table), 0, 5);
    expect(weight).toBeCloseTo(1 + (9 - 1) * (6 / 26), 9);
  });

  it('never reaches zero or runs away', () => {
    const model = hikerModel();
    for (let offset = 0; offset <= 180; offset += 5) {
      const weight = directionWeight(model, offset, 1);
      expect(weight).toBeGreaterThanOrEqual(0.2);
      expect(weight).toBeLessThanOrEqual(5);
    }
  });

  it('smooths over the width of a cell and gives 1 to a cell that covers the whole circle', () => {
    const model = hikerModel();
    expect(directionWeight(model, 0, 90)).toBeLessThan(directionWeight(model, 0, 5));
    expect(directionWeight(model, 40, 180)).toBeCloseTo(1, 9);
  });
});

describe('compassBearing', () => {
  it('turns the eight compass points into degrees clockwise from north', () => {
    expect(compassBearing('n')).toBe(0);
    expect(compassBearing('e')).toBe(90);
    expect(compassBearing('sw')).toBe(225);
    expect(compassBearing('nw')).toBe(315);
  });
});
