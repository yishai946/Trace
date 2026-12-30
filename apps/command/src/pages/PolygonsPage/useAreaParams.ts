import { useChoiceParam, useQueryParam } from '../../navigation/queryParams';
import { parseRange, writeRange } from '../../components/FilterDrawer/range';
import { RANGE_KEYS, SORT_KEYS, startsAscending, type Filters, type SortKey } from './listing';

const STATUSES = ['', 'active', 'unassigned', 'completed'] as const;
const DIRECTIONS = ['', 'asc', 'desc'] as const;

/** The areas page's name search, sort and filters, kept in the address. */
export function useAreaParams() {
  const [query, setQuery] = useQueryParam('q');
  const [sort, setSort] = useChoiceParam('sort', SORT_KEYS, 'status');
  const [direction, setDirection] = useChoiceParam('dir', DIRECTIONS, '');
  const [status, setStatus] = useChoiceParam('status', STATUSES, '');
  const [coverage, setCoverage] = useQueryParam('coverage');
  const [poa, setPoa] = useQueryParam('poa');
  const [density, setDensity] = useQueryParam('density');
  const [searching, setSearching] = useQueryParam('searching');
  const [assigned, setAssigned] = useQueryParam('assigned');
  const raw = { coverage, poa, density, searching, assigned };
  const write = {
    coverage: setCoverage,
    poa: setPoa,
    density: setDensity,
    searching: setSearching,
    assigned: setAssigned,
  };
  const ranges: Filters['ranges'] = {};
  for (const key of RANGE_KEYS) {
    const range = parseRange(raw[key]);
    if (range) ranges[key] = range;
  }
  const ascending = direction === '' ? startsAscending(sort) : direction === 'asc';
  return {
    query: query ?? '',
    setQuery: (next: string) => setQuery(next),
    sort,
    setSort: (next: SortKey) => {
      setSort(next);
      // A newly chosen sort starts in the direction that reads best.
      setDirection('');
    },
    ascending,
    setAscending: (next: boolean) => setDirection(next === startsAscending(sort) ? '' : next ? 'asc' : 'desc'),
    filters: { status, ranges },
    setFilters: (next: Filters) => {
      setStatus(next.status);
      for (const key of RANGE_KEYS) write[key](writeRange(next.ranges[key]));
    },
  };
}
