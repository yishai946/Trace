import { parseRange, writeRange } from '../../components/FilterDrawer/range';
import { usePathname } from '../../navigation/location';
import { useChoiceParam, useQueryParam } from '../../navigation/queryParams';
import { useRememberedText } from '../../navigation/rememberedText';
import { STATUS_IDS } from '../../mission/participantStatus';
import { ATTENTION_IDS, SORT_KEYS, type Filters, type SortKey } from './listing';

const DIRECTIONS = ['', 'asc', 'desc'] as const;

/**
 * The searchers page's sort and filters, kept in the address. The search is by a person's name, so it is only
 * remembered while the console is open.
 */
export function useSearcherParams() {
  const [query, setQuery] = useRememberedText(`${usePathname()}?q`);
  const [sort, setSort] = useChoiceParam('sort', SORT_KEYS, 'state');
  const [direction, setDirection] = useChoiceParam('dir', DIRECTIONS, '');
  const [status, setStatus] = useChoiceParam('status', ['', ...STATUS_IDS], '');
  const [attention, setAttention] = useChoiceParam('attention', ['', ...ATTENTION_IDS], '');
  const [area, setArea] = useQueryParam('area');
  const [battery, setBattery] = useQueryParam('battery');
  const ascending = direction !== 'desc';
  const filters: Filters = { status, attention, area: area ?? '', battery: parseRange(battery) };
  return {
    query,
    setQuery,
    sort,
    setSort: (next: SortKey) => {
      setSort(next);
      setDirection('');
    },
    ascending,
    setAscending: (next: boolean) => setDirection(next ? '' : 'desc'),
    filters,
    setFilters: (next: Filters) => {
      setStatus(next.status);
      setAttention(next.attention);
      setArea(next.area);
      setBattery(writeRange(next.battery));
    },
  };
}
