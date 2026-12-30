import type { MissionPolygon } from '@trace/schemas';
import { Fragment } from 'react';
import { SpacerItem } from '../../components/SpacerItem';
import { SpacerRow } from '../../components/SpacerRow';
import type { VirtualRows } from '../../hooks/useVirtualRows';
import type { PolygonPriority } from '../../mission/polygonPriority';
import type { PolygonRosterRow } from '../../mission/polygonRoster';
import type { AreaAssignment } from './AssignSearcher';
import { PoaHint } from './PoaHint';
import { PolygonCard } from './PolygonCard';
import { PolygonRow } from './PolygonRow';
import type { PolygonRowActions } from './RowActions';
import { SelectAll } from '../../components/SelectAll';
import type { Selection } from '../../hooks/useSelection';
import styles from './PolygonsPage.module.css';

interface PolygonListProps {
  rows: PolygonRosterRow[];
  /** Which of the rows are drawn: the ones near the view. */
  virtual: VirtualRows;
  phone?: boolean;
  onOpen: (polygon: MissionPolygon) => void;
  actions?: PolygonRowActions;
  assignment?: AreaAssignment;
  priorities: ReadonlyMap<string, PolygonPriority>;
  /** The marks for a group delete; missing once the polygons can no longer change. */
  selection?: Selection;
}

/** The areas as cards on the phone and as a table elsewhere. */
export function PolygonList({
  rows,
  virtual,
  phone,
  onOpen,
  actions,
  assignment,
  priorities,
  selection,
}: PolygonListProps) {
  const showPriority = priorities.size > 0;
  const columns = 5 + (selection ? 1 : 0) + (showPriority ? 2 : 0) + (actions ? 1 : 0);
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
        {selection && <SelectAll selection={selection} label="סימון כל האזורים" text="סימון הכל" />}
        <ul className={styles.cards} aria-label="רשימת אזורי חיפוש">
          {virtual.rows.map(({ index, gap, props }) => {
            const row = rows[index];
            const { 'aria-rowindex': _tableOnly, ...item } = props;
            return (
              row && (
                <Fragment key={row.polygon.id}>
                  <SpacerItem height={gap} />
                  <PolygonCard
                    {...rowProps(row)}
                    itemProps={{ ...item, 'aria-posinset': index + 1, 'aria-setsize': rows.length }}
                  />
                </Fragment>
              )
            );
          })}
          <SpacerItem height={virtual.after} />
        </ul>
      </>
    );
  }
  return (
    <table className={styles.table} aria-rowcount={virtual.rowCount}>
      <thead>
        <tr>
          {selection && (
            <th scope="col">
              <SelectAll selection={selection} label="סימון כל האזורים" />
            </th>
          )}
          <th scope="col" className={styles.nameColumn}>
            אזור
          </th>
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
        {virtual.rows.map(({ index, gap, props }) => {
          const row = rows[index];
          return (
            row && (
              <Fragment key={row.polygon.id}>
                <SpacerRow height={gap} columns={columns} />
                <PolygonRow {...rowProps(row)} trProps={props} />
              </Fragment>
            )
          );
        })}
        <SpacerRow height={virtual.after} columns={columns} />
      </tbody>
    </table>
  );
}
