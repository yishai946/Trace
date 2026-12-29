import type { MissionPolygon } from '@trace/schemas';
import type { PolygonPriority } from '../../mission/polygonPriority';
import type { PolygonRosterRow } from '../../mission/polygonRoster';
import type { AreaAssignment } from './AssignSearcher';
import { PoaHint } from './PoaHint';
import { PolygonCard } from './PolygonCard';
import { PolygonRow } from './PolygonRow';
import type { PolygonRowActions } from './RowActions';
import { SelectAll } from './SelectAll';
import type { Selection } from './useSelection';
import styles from './PolygonsPage.module.css';

interface PolygonListProps {
  rows: PolygonRosterRow[];
  phone?: boolean;
  onOpen: (polygon: MissionPolygon) => void;
  actions?: PolygonRowActions;
  assignment?: AreaAssignment;
  priorities: ReadonlyMap<string, PolygonPriority>;
  /** The marks for a group delete; missing once the polygons can no longer change. */
  selection?: Selection;
}

/** The areas as cards on the phone and as a table elsewhere. */
export function PolygonList({ rows, phone, onOpen, actions, assignment, priorities, selection }: PolygonListProps) {
  const showPriority = priorities.size > 0;
  const rowProps = (row: PolygonRosterRow) => ({
    row,
    onOpen,
    actions,
    assignment,
    priority: priorities.get(row.polygon.id),
    showPriority,
    selection,
  });
  if (phone) {
    return (
      <>
        {selection && <SelectAll selection={selection} label />}
        <ul className={styles.cards} aria-label="רשימת אזורי חיפוש">
          {rows.map((row) => (
            <PolygonCard key={row.polygon.id} {...rowProps(row)} />
          ))}
        </ul>
      </>
    );
  }
  return (
    <table className={styles.table}>
      <thead>
        <tr>
          {selection && (
            <th scope="col">
              <SelectAll selection={selection} />
            </th>
          )}
          <th scope="col">אזור</th>
          <th scope="col">סטטוס</th>
          <th scope="col">כיסוי</th>
          {showPriority && (
            <>
              <th scope="col">
                הסתברות (POA)
                <PoaHint />
              </th>
              <th scope="col">צפיפות</th>
            </>
          )}
          <th scope="col">מחפשים עכשיו</th>
          <th scope="col">משובצים</th>
          {actions && <th scope="col">פעולות</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <PolygonRow key={row.polygon.id} {...rowProps(row)} />
        ))}
      </tbody>
    </table>
  );
}
