import { distanceModel, selectDistanceTable } from '@trace/domain';
import { distanceMeters, hexCenter } from '@trace/geo';
import { describe, expect, it } from 'vitest';
import { computeProbability } from './probability.compute';

const origin: [number, number] = [34.5743, 31.6688];

/** Cells are wider than the default rings near the center; the mass of those rings must still land in the cells (#876). */
describe.each([
  ['dementia', 'urban'],
  ['hiker', 'temperate-mountain'],
  ['hiker', 'dry-flat'],
  ['child-4-6', 'urban'],
])('the map of %s on %s keeps the distance model mass', (categoryId, terrainType) => {
  it('leaves only the model rest of the world and puts the book mass near the point', async () => {
    const map = await computeProbability({ origin, categoryId, terrainType });
    const picked = selectDistanceTable(categoryId, terrainType);
    if (!map || !picked) throw new Error('no table');
    const model = distanceModel(categoryId, picked.selector);
    const cells = map.cells.map(({ cell, p }) => ({
      p,
      meters: distanceMeters(origin, hexCenter(origin, cell, map.cellSizeMeters)),
    }));
    const total = cells.reduce((sum, cell) => sum + cell.p, 0) + map.rowProbability;
    expect(total).toBeCloseTo(1, 9);
    expect(map.rowProbability).toBeCloseTo(model.rowProbability, 9);
    for (const meters of [(picked.table.p50 ?? 0) * 1000, (picked.table.p75 ?? 0) * 1000]) {
      const inside = cells.filter((cell) => cell.meters <= meters).reduce((sum, cell) => sum + cell.p, 0);
      // The cells are wide, so the line between inside and outside is not exact: within a fifth of a cell ring of the model.
      expect(Math.abs(inside - model.cdf(meters))).toBeLessThan(0.08);
    }
  });
});
