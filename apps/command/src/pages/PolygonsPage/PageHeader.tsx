import type { PolygonRosterRow } from '../../mission/polygonRoster';
import { countOf } from '../../plural';
import { AreaToolbar } from './AreaToolbar';
import { DeleteSelected } from './DeleteSelected';
import { NewAreaMenu, type NewAreaActions } from './NewAreaMenu';
import type { PolygonRowActions } from './RowActions';
import type { AreaList } from './useAreaList';
import type { Selection } from '../../hooks/useSelection';
import styles from './PolygonsPage.module.css';

interface PageHeaderProps {
  /** `undefined` while loading. */
  rows: PolygonRosterRow[] | undefined;
  /** How many areas there are before the search and the filters. */
  total: number | undefined;
  list: AreaList;
  hasMap: boolean;
  selection: Selection;
  /** Missing once the polygons can no longer change. */
  actions?: PolygonRowActions;
  newArea?: NewAreaActions;
  /** The phone header has room for the "+" alone (Cm07). */
  phone?: boolean;
}

/** The title and count, the search, sort and filter, the group delete of the marked areas, and "new area". */
export function PageHeader({ rows, total, list, hasMap, selection, actions, newArea, phone }: PageHeaderProps) {
  return (
    <div className={styles.section}>
      <h1 className={styles.title}>אזורי חיפוש</h1>
      {rows && total !== undefined && (
        <span className={styles.meta} role="status">
          {rows.length === total ? countOf(total, 'אזור אחד', 'אזורים') : `${rows.length} מתוך ${total} אזורים`}
        </span>
      )}
      <AreaToolbar list={list} hasMap={hasMap} />
      {actions && <DeleteSelected rows={rows ?? []} selection={selection} actions={actions} />}
      {newArea && (
        <span className={styles.end}>
          <NewAreaMenu {...newArea} compact={phone} />
        </span>
      )}
    </div>
  );
}
