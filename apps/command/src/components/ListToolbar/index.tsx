import { Input, SearchField, ToggleButton } from 'react-aria-components';
import { Button } from '../Button';
import { ArrowDownIcon, ArrowUpIcon, FunnelIcon } from '../icons';
import { SelectField } from '../SelectField';
import { Tip } from '../Tip';
import styles from './ListToolbar.module.css';

interface ListToolbarProps<K extends string> {
  searchLabel: string;
  query: string;
  onQueryChange: (query: string) => void;
  sort: K;
  sorts: readonly { id: K; label: string }[];
  onSortChange: (sort: K) => void;
  ascending: boolean;
  onToggleDirection: () => void;
  /** How many filters narrow the list now. */
  filterCount: number;
  filtersOpen: boolean;
  onToggleFilters: () => void;
}

/** The header of a list page: search by name, sort, direction and the funnel of the filters. */
export function ListToolbar<K extends string>(props: ListToolbarProps<K>) {
  const { sort, sorts, onSortChange, ascending, filterCount } = props;
  const direction = ascending ? 'סדר עולה' : 'סדר יורד';
  const funnel = filterCount > 0 ? `סינון (${filterCount} פעילים)` : 'סינון';
  return (
    <div className={styles.toolbar}>
      <SearchField
        aria-label={props.searchLabel}
        value={props.query}
        onChange={props.onQueryChange}
        className={styles.search}
      >
        <Input placeholder="חיפוש לפי שם" className={styles.input} />
      </SearchField>
      <SelectField
        label="מיון לפי"
        hideLabel
        value={sort}
        onChange={(next) => {
          const chosen = sorts.find(({ id }) => id === next);
          if (chosen) onSortChange(chosen.id);
        }}
        options={sorts}
        className={styles.sort}
      />
      <Tip label={direction}>
        <Button variant="icon" aria-label={direction} onPress={props.onToggleDirection}>
          {ascending ? <ArrowUpIcon /> : <ArrowDownIcon />}
        </Button>
      </Tip>
      <Tip label="סינון">
        <ToggleButton
          aria-label={funnel}
          className={styles.funnel}
          isSelected={props.filtersOpen}
          onChange={props.onToggleFilters}
          data-filtered={filterCount > 0 || undefined}
        >
          <FunnelIcon />
        </ToggleButton>
      </Tip>
    </div>
  );
}
