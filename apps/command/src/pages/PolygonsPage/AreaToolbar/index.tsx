import { Input, SearchField, ToggleButton } from 'react-aria-components';
import { Button } from '../../../components/Button';
import { ArrowDownIcon, ArrowUpIcon, FunnelIcon } from '../../../components/icons';
import { SelectField } from '../../../components/SelectField';
import { Tip } from '../../../components/Tip';
import { SORT_KEYS, type SortKey } from '../listing';
import type { AreaList } from '../useAreaList';
import styles from './AreaToolbar.module.css';

const SORTS: readonly { id: SortKey; label: string }[] = [
  { id: 'name', label: 'שם' },
  { id: 'number', label: 'מספר' },
  { id: 'status', label: 'סטטוס' },
  { id: 'poa', label: 'הסתברות' },
  { id: 'density', label: 'צפיפות' },
];

/** The header's search by name, sort, direction and funnel. */
export function AreaToolbar({ list, hasMap }: { list: AreaList; hasMap: boolean }) {
  const sorts = hasMap ? SORTS : SORTS.filter(({ id }) => id !== 'poa' && id !== 'density');
  const direction = list.ascending ? 'סדר עולה' : 'סדר יורד';
  const funnel = list.count > 0 ? `סינון (${list.count} פעילים)` : 'סינון';
  return (
    <div className={styles.toolbar}>
      <SearchField aria-label="חיפוש לפי שם אזור" value={list.query} onChange={list.setQuery} className={styles.search}>
        <Input placeholder="חיפוש לפי שם" className={styles.input} />
      </SearchField>
      <SelectField
        label="מיון לפי"
        hideLabel
        value={list.sort}
        onChange={(next) => list.setSort(SORT_KEYS.find((key) => key === next) ?? 'status')}
        options={sorts}
        className={styles.sort}
      />
      <Tip label={direction}>
        <Button variant="icon" aria-label={direction} onPress={list.toggleDirection}>
          {list.ascending ? <ArrowUpIcon /> : <ArrowDownIcon />}
        </Button>
      </Tip>
      <Tip label="סינון">
        <ToggleButton
          aria-label={funnel}
          className={styles.funnel}
          isSelected={list.open}
          onChange={list.toggleOpen}
          data-filtered={list.count > 0 || undefined}
        >
          <FunnelIcon />
        </ToggleButton>
      </Tip>
    </div>
  );
}
