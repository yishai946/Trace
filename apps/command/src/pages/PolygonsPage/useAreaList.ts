import { useState } from 'react';
import type { PolygonRosterRow } from '../../mission/polygonRoster';
import {
  filterAreas,
  filterCount,
  liveFilters,
  NO_FILTERS,
  rangeBounds,
  sortAreas,
  startsAscending,
  type Filters,
  type Priorities,
  type SortKey,
} from './listing';

/** The search, the sort and the filters of the areas page, and the rows they leave. */
export function useAreaList(rows: PolygonRosterRow[] | undefined, priorities: Priorities) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('status');
  const [ascending, setAscending] = useState(true);
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [open, setOpen] = useState(false);
  const hasMap = priorities.size > 0;
  const bounds = rangeBounds(rows ?? [], priorities);
  const live = liveFilters(filters, bounds, hasMap);
  // Without a probability map there is nothing to sort or filter by it.
  const usable: SortKey = !hasMap && (sort === 'poa' || sort === 'density') ? 'status' : sort;
  return {
    query,
    setQuery,
    sort: usable,
    setSort: (next: SortKey) => {
      setSort(next);
      setAscending(startsAscending(next));
    },
    ascending,
    toggleDirection: () => setAscending((value) => !value),
    filters,
    setFilters,
    count: filterCount(live),
    clear: () => {
      setQuery('');
      setFilters(NO_FILTERS);
    },
    open,
    toggleOpen: () => setOpen((value) => !value),
    bounds,
    visible: rows && sortAreas(filterAreas(rows, query, live, priorities), usable, ascending, priorities),
  };
}

export type AreaList = ReturnType<typeof useAreaList>;
