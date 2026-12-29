import type { PolygonRosterRow } from '../../mission/polygonRoster';
import { countOf } from '../../plural';
import { DeleteSelected } from './DeleteSelected';
import { NewAreaMenu, type NewAreaActions } from './NewAreaMenu';
import type { PolygonRowActions } from './RowActions';
import type { Selection } from './useSelection';
import styles from './PolygonsPage.module.css';

interface PageHeaderProps {
  /** `undefined` while loading. */
  rows: PolygonRosterRow[] | undefined;
  selection: Selection;
  /** Missing once the polygons can no longer change. */
  actions?: PolygonRowActions;
  newArea?: NewAreaActions;
  /** The phone header has room for the "+" alone (Cm07). */
  phone?: boolean;
}

/** The title and count, the group delete of the marked areas, and "new area". */
export function PageHeader({ rows, selection, actions, newArea, phone }: PageHeaderProps) {
  return (
    <div className={styles.section}>
      <h1 className={styles.title}>אזורי חיפוש</h1>
      {rows && <span className={styles.meta}>{countOf(rows.length, 'אזור אחד', 'אזורים')}</span>}
      {actions && <DeleteSelected rows={rows ?? []} selection={selection} actions={actions} />}
      {newArea && (
        <span className={styles.end}>
          <NewAreaMenu {...newArea} compact={phone} />
        </span>
      )}
    </div>
  );
}
