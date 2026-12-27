import data from './koester.json';
import { LPB_CATEGORY_INFO } from './categories';
import type {
  LpbCategory,
  LpbDispersionTable,
  LpbDistanceTable,
  LpbFindLocationTable,
  LpbScenarioTable,
  LpbTableScope,
} from './types';

export { LPB_CATEGORY_INFO } from './categories';
export type { LpbGroup } from './categories';
export type * from './types';

interface RawTable {
  category: string;
  subgroup: string | null;
  climate: string | null;
  terrain: string | null;
  printedPage: number;
  pdfPage: number;
  values: Record<string, number | null | undefined>;
  raw: Record<string, string | undefined>;
}

const tables: {
  distanceKm: RawTable[];
  findLocation: RawTable[];
  scenario: RawTable[];
  dispersionAngleDeg: RawTable[];
  dispersionAngleGeneral: RawTable[];
} = data;

function scopeOf(table: RawTable): LpbTableScope {
  const { category, subgroup, climate, terrain, printedPage, pdfPage } = table;
  return { category, subgroup, climate, terrain, source: { printedPage, pdfPage } };
}

/** Every table row but `n` is a label; `n` is the cases behind the column. */
function labels(table: RawTable): Record<string, number | null> {
  return Object.fromEntries(
    Object.entries(table.values)
      .filter(([label]) => label !== 'n')
      .map(([label, value]) => [label, value ?? null]),
  );
}

export const LPB_CATEGORIES: readonly LpbCategory[] = data.categories.flatMap((book) => {
  const info = LPB_CATEGORY_INFO.find((candidate) => candidate.id === book.id);
  if (!info) return [];
  return [
    {
      ...info,
      nameEn: book.nameEn,
      casesInBook: book.casesInBook,
      firstPrintedPage: book.firstPrintedPage,
      printedPages: book.printedPages,
      note: book.note,
    },
  ];
});

export function lpbCategory(id: string): LpbCategory | undefined {
  return LPB_CATEGORIES.find((category) => category.id === id);
}

const distanceTables: readonly LpbDistanceTable[] = tables.distanceKm.map((table) => ({
  ...scopeOf(table),
  n: table.values['n'] ?? null,
  p25: table.values['25%'] ?? null,
  p50: table.values['50%'] ?? null,
  p75: table.values['75%'] ?? null,
  p95: table.values['95%'] ?? null,
  raw: Object.fromEntries(
    Object.entries(table.raw).flatMap(([label, text]) => (text === undefined ? [] : [[label, text]])),
  ),
}));

const findLocationTables: readonly LpbFindLocationTable[] = tables.findLocation.map((table) => ({
  ...scopeOf(table),
  n: table.values['n'] ?? null,
  places: labels(table),
}));

const scenarioTables: readonly LpbScenarioTable[] = tables.scenario.map((table) => ({
  ...scopeOf(table),
  n: table.values['n'] ?? null,
  scenarios: labels(table),
}));

const toDispersion = (table: RawTable): LpbDispersionTable => ({
  ...scopeOf(table),
  n: table.values['n'] ?? null,
  p25: table.values['25%'] ?? null,
  p50: table.values['50%'] ?? null,
  p75: table.values['75%'] ?? null,
  p95: table.values['95%'] ?? null,
});
const dispersionTables: readonly LpbDispersionTable[] = tables.dispersionAngleDeg.map(toDispersion);
const generalDispersionTables: readonly LpbDispersionTable[] = tables.dispersionAngleGeneral.map(toDispersion);

/** The dispersion-angle tables of a category, by climate; empty when the book has none. */
export function lpbDispersionTables(categoryId: string): LpbDispersionTable[] {
  return dispersionTables.filter((table) => table.category === categoryId);
}

/**
 * The book's general dispersion table, all subjects pooled (page 81), one per climate. Less precise than a category's own:
 * it mixes categories. Used only for a category the book gives no table of its own.
 */
export function lpbGeneralDispersionTables(): LpbDispersionTable[] {
  return [...generalDispersionTables];
}

/** The distance tables of a category, one per ground the book separates; empty when the book has none. */
export function lpbDistanceTables(categoryId: string): LpbDistanceTable[] {
  return distanceTables.filter((table) => table.category === categoryId);
}

export function lpbFindLocationTables(categoryId: string): LpbFindLocationTable[] {
  return findLocationTables.filter((table) => table.category === categoryId);
}

export function lpbScenarioTables(categoryId: string): LpbScenarioTable[] {
  return scenarioTables.filter((table) => table.category === categoryId);
}
export * from './distance';
export * from './dispersion';
export * from './reach';

/**
 * The widest 95% distance from the last known point, in km, over the ground tables of a category; null when the
 * category is unknown or the book prints no 95% distance for it. The widest, so the area loaded for the search holds
 * every ground the category may be on.
 */
export function lpbRadius95Km(categoryId: string): number | null {
  const distances = lpbDistanceTables(categoryId).flatMap((table) => (table.p95 === null ? [] : [table.p95]));
  return distances.length > 0 ? Math.max(...distances) : null;
}
export * from './combine';
export * from './clues';
