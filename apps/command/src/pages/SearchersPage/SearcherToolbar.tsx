import { ListToolbar } from '../../components/ListToolbar';
import type { SortKey } from './listing';
import type { SearcherList } from './useSearcherList';

const SORTS: readonly { id: SortKey; label: string }[] = [
  { id: 'state', label: 'סטטוס' },
  { id: 'name', label: 'שם' },
  { id: 'callsign', label: 'מספר' },
  { id: 'battery', label: 'סוללה' },
  { id: 'updated', label: 'עדכון אחרון' },
];

/** The searchers' search by name, sort, direction and funnel. */
export function SearcherToolbar({ list }: { list: SearcherList }) {
  return (
    <ListToolbar
      searchLabel="חיפוש לפי שם מחפש"
      query={list.query}
      onQueryChange={list.setQuery}
      sort={list.sort}
      sorts={SORTS}
      onSortChange={list.setSort}
      ascending={list.ascending}
      onToggleDirection={list.toggleDirection}
      filterCount={list.count}
      filtersOpen={list.open}
      onToggleFilters={list.toggleOpen}
    />
  );
}
