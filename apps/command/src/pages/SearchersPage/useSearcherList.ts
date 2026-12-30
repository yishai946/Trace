import type { MissionPolygon, Participant } from '@trace/schemas';
import { useState } from 'react';
import { filterCount, filterSearchers, NO_AREA, NO_FILTERS, sortSearchers, type Alerts } from './listing';
import { useSearcherParams } from './useSearcherParams';

/** The search, the sort and the filters of the searchers page, and the searchers they leave. */
export function useSearcherList(
  participants: readonly Participant[] | undefined,
  polygons: readonly MissionPolygon[],
  alerts: Alerts,
  missionEnded: boolean,
) {
  const { query, setQuery, sort, setSort, ascending, setAscending, filters, setFilters } = useSearcherParams();
  const [open, setOpen] = useState(false);
  // An area that is gone (or an address typed by hand) filters nothing.
  const known = filters.area === NO_AREA || polygons.some((polygon) => polygon.id === filters.area);
  // "Ended" is not offered during the mission, so an address that asks for it filters nothing either.
  const offered = missionEnded || filters.status !== 'ended';
  const live = { ...filters, area: known ? filters.area : '', status: offered ? filters.status : ('' as const) };
  return {
    query,
    setQuery,
    sort,
    setSort,
    ascending,
    toggleDirection: () => setAscending(!ascending),
    filters: live,
    setFilters,
    count: filterCount(live),
    clear: () => {
      setQuery('');
      setFilters(NO_FILTERS);
    },
    open,
    toggleOpen: () => setOpen((value) => !value),
    visible:
      participants && sortSearchers(filterSearchers(participants, query, live, alerts), sort, ascending, alerts.sos),
  };
}

export type SearcherList = ReturnType<typeof useSearcherList>;
