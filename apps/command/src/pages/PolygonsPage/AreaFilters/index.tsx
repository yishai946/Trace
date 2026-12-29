import { Button } from '../../../components/Button';
import { SelectField } from '../../../components/SelectField';
import { POLYGON_STATUS_LABEL } from '../../../mission/PolygonMark';
import { withRange, type RangeKey } from '../listing';
import type { AreaList } from '../useAreaList';
import { RangeFilter } from './RangeFilter';
import { useDrawerFocus } from './useDrawerFocus';
import styles from './AreaFilters.module.css';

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
  const drawer = useDrawerFocus(open);
  return (
    <aside
      className={styles.drawer}
      data-open={open || undefined}
      aria-label="סינון אזורים"
      inert={!open}
      {...drawer}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && !event.defaultPrevented) list.toggleOpen();
      }}
    >
      <div className={styles.filters}>
        <div className={styles.head}>
          <h2 className={styles.title}>סינון</h2>
          <Button size="sm" isDisabled={count === 0 && list.query === ''} onPress={list.clear}>
            נקה
          </Button>
          <Button variant="icon" aria-label="סגור סינון" onPress={list.toggleOpen}>
            ×
          </Button>
        </div>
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
      </div>
    </aside>
  );
}
