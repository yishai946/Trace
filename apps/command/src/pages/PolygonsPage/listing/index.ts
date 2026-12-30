import type { PolygonStatus } from '@trace/schemas';
import { clampRange, rangesWith, type Range } from '../../../components/FilterDrawer/range';
import type { PolygonPriority } from '../../../mission/polygonPriority';
import { shownPercent } from '../../../map/probability/percent';
import { STATUS_ORDER, type PolygonRosterRow } from '../../../mission/polygonRoster';

export const SORT_KEYS = ['name', 'number', 'status', 'poa', 'density'] as const;
export type SortKey = (typeof SORT_KEYS)[number];

/** The values an area is filtered by, each a number with a range: shares are in percent, as the page shows them. */
export const RANGE_KEYS = ['coverage', 'poa', 'density', 'searching', 'assigned'] as const;
export type RangeKey = (typeof RANGE_KEYS)[number];
export type { Range };

export interface Filters {
  /** Empty for every status. */
  status: PolygonStatus | '';
  /** Only the ranges the commander narrowed: a full range is left out, so it cannot hide new areas. */
  ranges: Partial<Record<RangeKey, Range>>;
}

export const NO_FILTERS: Filters = { status: '', ranges: {} };

export type Priorities = ReadonlyMap<string, PolygonPriority>;

/** Which way a sort reads best when first chosen: the most likely areas first, names and numbers from the start. */
export const startsAscending = (sort: SortKey) => sort !== 'poa' && sort !== 'density';

/** The short number at the start of an area's name ("7 · …" or "פוליגון 7"); a custom name has none. */
export function areaNumber(name: string): number | null {
  const digits = /^(?:פוליגון\s+)?(\d+)/.exec(name)?.[1];
  return digits === undefined ? null : Number(digits);
}

export function valueOf(row: PolygonRosterRow, key: RangeKey, priorities: Priorities): number {
  switch (key) {
    case 'coverage':
      // Not yet calculated shows as 0% on the map.
      return Math.round(row.coverage ?? 0);
    case 'poa':
      return shownPercent(priorities.get(row.polygon.id)?.current ?? 0);
    case 'density':
      return shownPercent(priorities.get(row.polygon.id)?.density ?? 0);
    case 'searching':
      return row.searching.length;
    case 'assigned':
      return row.assigned.length;
  }
}

export function filterAreas(
  rows: readonly PolygonRosterRow[],
  query: string,
  filters: Filters,
  priorities: Priorities,
) {
  const text = query.trim().toLocaleLowerCase('he');
  return rows.filter(
    (row) =>
      row.polygon.name.toLocaleLowerCase('he').includes(text) &&
      (filters.status === '' || row.status === filters.status) &&
      RANGE_KEYS.every((key) => {
        const range = filters.ranges[key];
        if (!range) return true;
        const value = valueOf(row, key, priorities);
        return value >= range[0] && value <= range[1];
      }),
  );
}

const byName = (a: PolygonRosterRow, b: PolygonRosterRow) =>
  a.polygon.name.localeCompare(b.polygon.name, 'he', { numeric: true });

/** Sorts by the chosen value, then by name; areas with no number stay last in both directions. */
export function sortAreas(
  rows: readonly PolygonRosterRow[],
  sort: SortKey,
  ascending: boolean,
  priorities: Priorities,
): PolygonRosterRow[] {
  const direction = ascending ? 1 : -1;
  const compare = (a: PolygonRosterRow, b: PolygonRosterRow): number => {
    if (sort === 'name') return byName(a, b) * direction;
    if (sort === 'number') {
      const [x, y] = [areaNumber(a.polygon.name), areaNumber(b.polygon.name)];
      if (x === null || y === null) return Number(x === null) - Number(y === null) || byName(a, b);
      return (x - y) * direction || byName(a, b);
    }
    const difference =
      sort === 'status'
        ? STATUS_ORDER[a.status] - STATUS_ORDER[b.status]
        : valueOf(a, sort, priorities) - valueOf(b, sort, priorities);
    return difference * direction || byName(a, b);
  };
  return [...rows].sort(compare);
}

/** The full range of each filter: coverage to 100%, the others to the largest value among the areas. */
export function rangeBounds(rows: readonly PolygonRosterRow[], priorities: Priorities): Record<RangeKey, Range> {
  const upTo = (key: RangeKey): Range => [
    0,
    Math.max(1, ...rows.map((row) => Math.ceil(valueOf(row, key, priorities)))),
  ];
  return {
    coverage: [0, 100],
    poa: upTo('poa'),
    density: upTo('density'),
    searching: upTo('searching'),
    assigned: upTo('assigned'),
  };
}

/** The filters that apply now: ranges inside today's bounds, and none by probability while there is no map. */
export function liveFilters({ status, ranges }: Filters, bounds: Record<RangeKey, Range>, hasMap: boolean): Filters {
  const live: Filters['ranges'] = {};
  for (const key of RANGE_KEYS) {
    const range = ranges[key];
    if (range && (hasMap || (key !== 'poa' && key !== 'density'))) live[key] = clampRange(range, bounds[key]);
  }
  return { status, ranges: live };
}

export const filterCount = ({ status, ranges }: Filters) => Number(status !== '') + Object.keys(ranges).length;

/** The filters with one range set. */
export const withRange = (filters: Filters, key: RangeKey, range: Range, bounds: Range): Filters => ({
  ...filters,
  ranges: rangesWith(filters.ranges, key, range, bounds),
});
