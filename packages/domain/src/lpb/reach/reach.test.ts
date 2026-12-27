import { describe, expect, it } from 'vitest';
import { LPB_CATEGORIES } from '../index';
import { combineLayers } from '../combine';
import { distanceModel, selectDistanceTable } from '../distance';
import { MIN_REACH_METERS, REACH_SPEED_KMH, limitedToReach, reachSince } from './index';

const HOUR = 3_600_000;

describe('reachSince', () => {
  it('has a speed, or an explicit null, for every category of the book', () => {
    for (const category of LPB_CATEGORIES) expect(REACH_SPEED_KMH).toHaveProperty(category.id);
  });

  it('is the speed of the category times the time, lowered by mobility', () => {
    expect(reachSince({ categoryId: 'hiker', mobility: null, elapsedMs: 2 * HOUR })).toEqual({
      speedKmh: 6,
      meters: 12000,
    });
    expect(reachSince({ categoryId: 'hiker', mobility: 'full', elapsedMs: HOUR })?.meters).toBe(6000);
    expect(reachSince({ categoryId: 'hiker', mobility: 'limited', elapsedMs: HOUR })?.meters).toBe(3000);
    expect(reachSince({ categoryId: 'hiker', mobility: 'very-limited', elapsedMs: HOUR })?.meters).toBe(1500);
  });

  it('keeps a minimum around the last known point', () => {
    expect(reachSince({ categoryId: 'hiker', mobility: null, elapsedMs: 0 })?.meters).toBe(MIN_REACH_METERS);
  });

  it('gives no limit to a category that does not walk, or for a time that is unknown or wrong', () => {
    for (const categoryId of ['vehicle', 'aircraft', 'atv', 'mountain-biker', 'water-related', 'abduction']) {
      expect(reachSince({ categoryId, mobility: null, elapsedMs: HOUR })).toBeNull();
    }
    expect(reachSince({ categoryId: 'hiker', mobility: null, elapsedMs: null })).toBeNull();
    expect(reachSince({ categoryId: 'hiker', mobility: null, elapsedMs: -HOUR })).toBeNull();
    expect(reachSince({ categoryId: 'hiker', mobility: null, elapsedMs: Number.NaN })).toBeNull();
    expect(reachSince({ categoryId: 'unknown', mobility: null, elapsedMs: HOUR })).toBeNull();
  });
});

describe('limitedToReach', () => {
  const picked = selectDistanceTable('hiker', 'temperate-mountain');
  if (!picked) throw new Error('hiker has a table');
  const model = distanceModel('hiker', picked.selector);

  it('conditions the book distribution on being within reach, with nothing left outside', () => {
    const reach = (picked.table.p50 ?? 0) * 1000;
    const limited = limitedToReach(model, reach);
    expect(limited.maxMeters).toBe(reach);
    expect(limited.cdf(reach)).toBeCloseTo(1, 12);
    expect(limited.rowProbability).toBe(0);
    expect(limited.cdf(reach / 2)).toBeCloseTo(model.cdf(reach / 2) / model.cdf(reach), 12);
    expect(limited.cdf(reach * 3)).toBeCloseTo(1, 12);
  });

  it('changes nothing once the reach passes the map range', () => {
    expect(limitedToReach(model, model.maxMeters)).toBe(model);
    expect(limitedToReach(model, model.maxMeters * 2)).toBe(model);
  });

  it('puts the whole mass inside the reach when the cells are combined', () => {
    const reach = 1000;
    const limited = limitedToReach(model, reach);
    const cells = Array.from({ length: 60 }, (_, index) => ({
      distanceMeters: index * 50,
      areaSquareMeters: 2500,
      weight: 1,
    }));
    const result = combineLayers(cells, limited);
    const total = result.probabilities.reduce((sum, p) => sum + p, 0) + result.rowProbability;
    expect(total).toBeCloseTo(1, 9);
    expect(result.rowProbability).toBeCloseTo(0, 9);
    cells.forEach((cell, index) => {
      if (cell.distanceMeters - 30 > reach) expect(result.probabilities[index]).toBe(0);
    });
  });
});
