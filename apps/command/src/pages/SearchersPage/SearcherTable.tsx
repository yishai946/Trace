import type { MissionPolygon, Participant } from '@trace/schemas';
import { Fragment } from 'react';
import { SelectAll } from '../../components/SelectAll';
import { SpacerRow } from '../../components/SpacerRow';
import type { Selection } from '../../hooks/useSelection';
import type { useVirtualRows } from '../../hooks/useVirtualRows';
import { SearcherRow, type SearcherRowActions } from './SearcherRow';
import type { AssignmentAdvice } from '../../mission/assignmentAdvice';
import type { Alerts } from './listing';
import styles from './SearchersPage.module.css';

interface SearcherTableProps extends SearcherRowActions {
  searchers: readonly Participant[];
  virtual: Omit<ReturnType<typeof useVirtualRows>, 'attach'>;
  polygons: MissionPolygon[];
  alerts: Alerts;
  advice?: AssignmentAdvice;
  selection?: Selection;
}

/** The searchers as a table of which only the rows near the view are drawn. */
export function SearcherTable({
  searchers,
  virtual,
  polygons,
  alerts,
  advice,
  selection,
  ...actions
}: SearcherTableProps) {
  const polygonName = (id: string | null) => polygons.find((p) => p.id === id)?.name ?? '—';
  const columns = selection ? 6 : 5;
  return (
    <table className={styles.table} aria-rowcount={virtual.rowCount}>
      <thead>
        <tr>
          {selection && (
            <th scope="col" className={styles.selectColumn}>
              <SelectAll selection={selection} label="סימון כל המחפשים" />
            </th>
          )}
          <th scope="col" className={styles.whoColumn}>
            מחפש
          </th>
          <th scope="col" className={styles.statusColumn}>
            סטטוס
          </th>
          <th scope="col" className={styles.areaColumn}>
            פוליגון
          </th>
          <th scope="col" className={styles.deviceColumn}>
            מצב מכשיר
          </th>
          <th scope="col">
            <span className={styles.srOnly}>פעולות</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {virtual.rows.map(({ index, gap, props }) => {
          const p = searchers[index];
          return (
            p && (
              <Fragment key={p.id}>
                <SpacerRow height={gap} columns={columns} />
                <SearcherRow
                  rowProps={props}
                  participant={p}
                  polygonName={polygonName(p.polygonId)}
                  polygons={polygons}
                  advice={advice}
                  outside={alerts.outside.has(p.id)}
                  sos={alerts.sos.has(p.id)}
                  selection={selection}
                  {...actions}
                />
              </Fragment>
            )
          );
        })}
        <SpacerRow height={virtual.after} columns={columns} />
      </tbody>
    </table>
  );
}
