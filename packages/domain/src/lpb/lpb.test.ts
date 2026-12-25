import { describe, expect, it } from 'vitest';
import data from './koester.json';
import {
  LPB_CATEGORIES,
  LPB_CATEGORY_INFO,
  lpbCategory,
  lpbDistanceTables,
  lpbFindLocationTables,
  lpbScenarioTables,
} from './index';

const ids = LPB_CATEGORIES.map((category) => category.id);

describe('lpb categories', () => {
  it('has every category of the data once, each with Hebrew and English names', () => {
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(data.categories.length);
    expect(LPB_CATEGORY_INFO.length).toBe(data.categories.length);
    for (const category of LPB_CATEGORIES) {
      expect(category.nameHe.length).toBeGreaterThan(0);
      expect(category.nameEn.length).toBeGreaterThan(0);
      expect(category.firstPrintedPage).toBeGreaterThan(0);
    }
  });

  it('finds a category by id', () => {
    expect(lpbCategory('hiker')?.nameEn).toBe('Hiker');
    expect(lpbCategory('nobody')).toBeUndefined();
  });
});

describe('lpb distance tables', () => {
  const all = ids.flatMap((id) => lpbDistanceTables(id));

  it('belong to a known category and name their page', () => {
    expect(all.length).toBe(data.distanceKm.length);
    for (const table of all) {
      expect(ids).toContain(table.category);
      expect(table.source.printedPage).toBeGreaterThan(0);
      expect(table.source.pdfPage).toBe(table.source.printedPage + 20);
    }
  });

  it('have rising percentiles wherever the book prints them', () => {
    for (const table of all) {
      const printed = [table.p25, table.p50, table.p75, table.p95].filter((value): value is number => value !== null);
      printed.forEach((value, index) => {
        if (index > 0) expect(value).toBeGreaterThanOrEqual(printed[index - 1] ?? 0);
      });
    }
  });

  it('keeps what the book leaves blank as null and does not fill it in', () => {
    const urbanHiker = lpbDistanceTables('hiker').find((table) => table.climate === 'urban');
    expect(urbanHiker).toMatchObject({ p25: null, p50: 2.6, p75: null, p95: null, n: 8 });
  });

  it('matches a hand check against the book (Hiker, temperate mountain)', () => {
    const table = lpbDistanceTables('hiker').find((t) => t.climate === 'temperate' && t.terrain === 'mountain');
    expect(table).toMatchObject({ n: 568, p25: 1.1, p50: 3.1, p75: 5.8, p95: 18.3, source: { printedPage: 184 } });
  });

  it('does not expose a misprinted fractional case count as n', () => {
    const study = lpbDistanceTables('abduction').find((table) => table.climate === 'US_study');
    expect(study?.n).toBeNull();
    expect(study?.raw['n']).toBe('0.3');
    for (const table of all) expect(table.n === null || Number.isInteger(table.n)).toBe(true);
  });

  it('keeps a printed non-number as text', () => {
    const withRaw = all.filter((table) => Object.keys(table.raw).length > 0);
    expect(withRaw.length).toBeGreaterThan(0);
    for (const table of withRaw) {
      for (const label of Object.keys(table.raw)) {
        expect(['n', '25%', '50%', '75%', '95%']).toContain(label);
      }
    }
  });
});

describe('lpb find-location and scenario tables', () => {
  it('give the share by place and by scenario with their cases', () => {
    const hiker = lpbFindLocationTables('hiker').find((table) => table.climate === 'temperate');
    expect(hiker).toMatchObject({ n: 312, places: { Structure: 13, Road: 13, Linear: 25, Drainage: 12 } });
    const scenario = lpbScenarioTables('hiker')[0];
    expect(scenario?.scenarios).toMatchObject({ Lost: 68, Avalanche: null });
  });

  it('are empty for a category the book has none for', () => {
    expect(lpbFindLocationTables('nobody')).toEqual([]);
    expect(lpbScenarioTables('nobody')).toEqual([]);
  });
});
