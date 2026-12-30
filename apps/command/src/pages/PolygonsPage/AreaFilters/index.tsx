import { FilterDrawer } from '../../../components/FilterDrawer';
import { RangeFilter } from '../../../components/FilterDrawer/RangeFilter';
import { SelectField } from '../../../components/SelectField';
import { POLYGON_STATUS_LABEL } from '../../../mission/PolygonMark';
import { withRange, type RangeKey } from '../listing';
import type { AreaList } from '../useAreaList';

const RANGES: readonly { key: RangeKey; label: string; unit?: string; step?: number; needsMap?: boolean }[] = [
  { key: 'coverage', label: 'כיסוי', unit: '%' },
  { key: 'poa', label: 'הסתברות', unit: '%', step: 0.1, needsMap: true },
  { key: 'density', label: 'צפיפות (לקמ״ר)', unit: '%', step: 0.1, needsMap: true },
  { key: 'searching', label: 'מחפשים עכשיו' },
  { key: 'assigned', label: 'משובצים' },
];

const STATUS_IDS = ['active', 'unassigned', 'completed'] as const;
const STATUSES = STATUS_IDS.map((id) => ({ id, label: POLYGON_STATUS_LABEL[id] }));

/** The filters beside the areas: every one with its full range until narrowed, applied as it changes. */
export function AreaFilters({ list, hasMap }: { list: AreaList; hasMap: boolean }) {
  const { filters, setFilters, bounds, open, count } = list;
  return (
    <FilterDrawer
      label="סינון אזורים"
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
        options={STATUSES}
      />
      {RANGES.filter(({ needsMap }) => hasMap || !needsMap).map(({ key, label, unit, step }) => (
        <RangeFilter
          key={key}
          label={label}
          unit={unit}
          step={step}
          bounds={bounds[key]}
          value={filters.ranges[key]}
          onChange={(value) => setFilters(withRange(filters, key, value, bounds[key]))}
        />
      ))}
    </FilterDrawer>
  );
}
