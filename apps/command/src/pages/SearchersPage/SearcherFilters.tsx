import type { MissionPolygon } from '@trace/schemas';
import { FilterDrawer } from '../../components/FilterDrawer';
import { RangeFilter } from '../../components/FilterDrawer/RangeFilter';
import { rangesWith } from '../../components/FilterDrawer/range';
import { SelectField } from '../../components/SelectField';
import { STATUS_IDS, STATUS_LABEL } from '../../mission/participantStatus';
import { ATTENTION_IDS, BATTERY_BOUNDS, NO_AREA, type AttentionId } from './listing';
import type { SearcherList } from './useSearcherList';

const ATTENTION_LABEL: Record<AttentionId, string> = {
  sos: 'SOS פעיל',
  offline: 'לא מקוון',
  gps: 'GPS לא זמין',
  battery: 'סוללה חלשה',
  outside: 'מחוץ לפוליגון',
};

const ATTENTION = ATTENTION_IDS.map((id) => ({ id, label: ATTENTION_LABEL[id] }));

/** The filters beside the searchers. */
export function SearcherFilters({
  list,
  polygons,
  missionEnded,
}: {
  list: SearcherList;
  polygons: readonly MissionPolygon[];
  missionEnded: boolean;
}) {
  const { filters, setFilters, open, count } = list;
  // "Ended" is listed only once the mission ended: until then those who left are not on the page.
  const statuses = STATUS_IDS.filter((id) => missionEnded || id !== 'ended');
  return (
    <FilterDrawer
      label="סינון מחפשים"
      open={open}
      canClear={count > 0 || list.query !== ''}
      onClear={list.clear}
      onClose={list.toggleOpen}
    >
      <SelectField
        label="סטטוס"
        noneLabel="הכול"
        value={filters.status}
        onChange={(next) => setFilters({ ...filters, status: STATUS_IDS.find((id) => id === next) ?? '' })}
        options={statuses.map((id) => ({ id, label: STATUS_LABEL[id] }))}
      />
      <SelectField
        label="שיבוץ"
        noneLabel="הכול"
        value={filters.area}
        onChange={(area) => setFilters({ ...filters, area })}
        options={[{ id: NO_AREA, label: 'ללא אזור' }, ...polygons.map(({ id, name }) => ({ id, label: name }))]}
      />
      <SelectField
        label="דורש תשומת לב"
        noneLabel="הכול"
        value={filters.attention}
        onChange={(next) => setFilters({ ...filters, attention: ATTENTION_IDS.find((id) => id === next) ?? '' })}
        options={ATTENTION}
      />
      <RangeFilter
        label="סוללה"
        unit="%"
        bounds={BATTERY_BOUNDS}
        value={filters.battery}
        onChange={(value) => {
          const { battery } = rangesWith({ battery: filters.battery }, 'battery', value, BATTERY_BOUNDS);
          setFilters({ ...filters, battery });
        }}
      />
    </FilterDrawer>
  );
}
