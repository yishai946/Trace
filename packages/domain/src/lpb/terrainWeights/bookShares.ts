import { lpbFindLocationTables } from '..';
import type { LpbFindLocationTable } from '../types';
import type { PlaceClass } from './types';

/** Share (0-1) of the book's finds at each place class; a blank cell is null. */
export type BookShares = Record<PlaceClass, number | null>;

export interface BookTable {
  table: LpbFindLocationTable;
  shares: BookShares;
}

const hasShare = (table: LpbFindLocationTable) => Object.values(table.places).some((share) => share !== null);

function shareOf(table: LpbFindLocationTable, place: PlaceClass): number | null {
  const label = Object.keys(table.places).find((name) => name.toLowerCase() === place);
  const share = label === undefined ? null : (table.places[label] ?? null);
  return share === null ? null : share / 100;
}

const sharesOf = (table: LpbFindLocationTable): BookShares => ({
  structure: shareOf(table, 'structure'),
  road: shareOf(table, 'road'),
  linear: shareOf(table, 'linear'),
  drainage: shareOf(table, 'drainage'),
  water: shareOf(table, 'water'),
  woods: shareOf(table, 'woods'),
  brush: shareOf(table, 'brush'),
  scrub: shareOf(table, 'scrub'),
  field: shareOf(table, 'field'),
  rock: shareOf(table, 'rock'),
});

/**
 * The find-location table of a category for a climate: the asked climate, then temperate, then dry, then any table; in
 * each step the one with most cases, and tables with a case count before those without. Null when the book has no
 * table with a number in it.
 */
export function bookTableOf(categoryId: string, climate?: string): BookTable | null {
  const tables = lpbFindLocationTables(categoryId).filter(hasShare);
  const order = [climate, 'temperate', 'dry'];
  const byCases = (a: LpbFindLocationTable, b: LpbFindLocationTable) => (b.n ?? -1) - (a.n ?? -1);
  const chosen =
    order.flatMap((name) =>
      tables
        .filter((table) => table.climate === name)
        .sort(byCases)
        .slice(0, 1),
    )[0] ?? [...tables].sort(byCases)[0];
  return chosen ? { table: chosen, shares: sharesOf(chosen) } : null;
}
