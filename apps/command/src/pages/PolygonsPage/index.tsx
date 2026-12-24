import type { MissionPolygon, Participant } from '@trace/schemas';
import { ListState } from '../../components/ListState';
import { polygonRoster } from '../../mission/polygonRoster';
import { PolygonCard } from './PolygonCard';
import { PolygonRow } from './PolygonRow';
import type { PolygonRowActions } from './RowActions';
import { countOf } from '../../plural';
import styles from './PolygonsPage.module.css';

export interface PolygonsPageProps {
  /** `undefined` while loading. */
  polygons: MissionPolygon[] | undefined;
  /** `undefined` while loading: who is assigned decides each polygon's status. */
  participants: Participant[] | undefined;
  loadFailed: boolean;
  onRetry: () => void;
  /** A click on a row opens the polygon on the map, selected (UC-C06, UC-C07). */
  onOpen: (polygon: MissionPolygon) => void;
  /** The actions in each row; missing once the polygons can no longer change (the mission ended). */
  actions?: PolygonRowActions;
  /** Why the last action failed. */
  actionError?: string | null;
  /** The phone layout (Cm07): a card per area in one column, without the panel frame. */
  phone?: boolean;
}

/** The search areas (UC-C06, UC-C07): every polygon with its coverage, who searches it now and who is assigned. */
export function PolygonsPage({
  polygons,
  participants,
  loadFailed,
  onRetry,
  onOpen,
  actions,
  actionError,
  phone,
}: PolygonsPageProps) {
  const rows = polygons && participants ? polygonRoster(polygons, participants) : undefined;
  return (
    <section className={styles.panel} data-phone={phone || undefined} aria-label="אזורי חיפוש">
      <div className={styles.section}>
        <h1 className={styles.title}>אזורי חיפוש</h1>
        {rows && <span className={styles.meta}>{countOf(rows.length, 'אזור אחד', 'אזורים')}</span>}
      </div>
      <div className={styles.body}>
        {actionError && (
          <p role="alert" className={styles.error}>
            {actionError}
          </p>
        )}
        <ListState
          items={rows}
          loadFailed={loadFailed}
          onRetry={onRetry}
          className={styles.empty}
          text={{
            failed: 'לא ניתן לטעון אזורי חיפוש מהשרת.',
            loading: 'טוען אזורי חיפוש…',
            empty: 'עוד אין אזורי חיפוש. ציירו פוליגון במפה.',
          }}
        >
          {(rows) =>
            phone ? (
              <ul className={styles.cards} aria-label="רשימת אזורי חיפוש">
                {rows.map((row) => (
                  <PolygonCard key={row.polygon.id} row={row} onOpen={onOpen} actions={actions} />
                ))}
              </ul>
            ) : (
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">אזור</th>
                    <th scope="col">סטטוס</th>
                    <th scope="col">כיסוי</th>
                    <th scope="col">מחפשים עכשיו</th>
                    <th scope="col">משובצים</th>
                    {actions && <th scope="col">פעולות</th>}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <PolygonRow key={row.polygon.id} row={row} onOpen={onOpen} actions={actions} />
                  ))}
                </tbody>
              </table>
            )
          }
        </ListState>
      </div>
    </section>
  );
}
