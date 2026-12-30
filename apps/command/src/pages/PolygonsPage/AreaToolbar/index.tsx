import { ListToolbar } from '../../../components/ListToolbar';
import type { SortKey } from '../listing';
import type { AreaList } from '../useAreaList';

const SORTS: readonly { id: SortKey; label: string }[] = [
  { id: 'name', label: 'שם' },
  { id: 'number', label: 'מספר' },
  { id: 'status', label: 'סטטוס' },
  { id: 'poa', label: 'הסתברות' },
  { id: 'density', label: 'צפיפות' },
];

/** The areas' search by name, sort, direction and funnel. */
export function AreaToolbar({ list, hasMap }: { list: AreaList; hasMap: boolean }) {
  return (
    <ListToolbar
      searchLabel="חיפוש לפי שם אזור"
      query={list.query}
      onQueryChange={list.setQuery}
      sort={list.sort}
      sorts={hasMap ? SORTS : SORTS.filter(({ id }) => id !== 'poa' && id !== 'density')}
      onSortChange={list.setSort}
      ascending={list.ascending}
      onToggleDirection={list.toggleDirection}
      filterCount={list.count}
      filtersOpen={list.open}
      onToggleFilters={list.toggleOpen}
    />
  );
}
