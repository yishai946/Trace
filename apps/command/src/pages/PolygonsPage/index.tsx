import type { MissionPolygon, Participant } from '@trace/schemas';
import { ListState } from '../../components/ListState';
import { polygonRoster } from '../../mission/polygonRoster';
import { PolygonList } from './PolygonList';
import { DeleteSelected } from './DeleteSelected';
import { useSelection } from './useSelection';
import type { PolygonRowActions } from './RowActions';
import { countOf } from '../../plural';
import { SelectField } from '../../components/SelectField';
import { sortByPriority, type PolygonPriority, type PolygonSort } from '../../mission/polygonPriority';
import { useState } from 'react';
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
  /** What each polygon holds of the probability map (UC-C25); empty while there is no map. */
  priorities?: ReadonlyMap<string, PolygonPriority>;
}

/** The search areas (UC-C06, UC-C07): every polygon with its coverage, who searches it now and who is assigned. */
const NO_PRIORITIES: ReadonlyMap<string, PolygonPriority> = new Map();

const SORTS = [
  { id: 'poa', label: 'הסתברות (POA)' },
  { id: 'density', label: 'צפיפות (POA לקמ״ר)' },
] as const;

export function PolygonsPage({
  polygons,
  participants,
  loadFailed,
  onRetry,
  onOpen,
  actions,
  actionError,
  phone,
  priorities = NO_PRIORITIES,
}: PolygonsPageProps) {
  const [sort, setSort] = useState<PolygonSort>('status');
  const showPriority = priorities.size > 0;
  const roster = polygons && participants ? polygonRoster(polygons, participants) : undefined;
  const rows = roster && sortByPriority(roster, showPriority ? sort : 'status', priorities);
  const selection = useSelection(rows?.map((row) => row.polygon.id) ?? []);
  return (
    <section className={styles.panel} data-phone={phone || undefined} aria-label="אזורי חיפוש">
      <div className={styles.section}>
        <h1 className={styles.title}>אזורי חיפוש</h1>
        {rows && <span className={styles.meta}>{countOf(rows.length, 'אזור אחד', 'אזורים')}</span>}
        {actions && <DeleteSelected rows={rows ?? []} selection={selection} actions={actions} />}
      </div>
      <div className={styles.body}>
        {showPriority && (
          <>
            <SelectField
              label="מיון"
              noneLabel="לפי סטטוס ושם"
              value={sort === 'status' ? '' : sort}
              onChange={(next) => setSort(next === 'poa' || next === 'density' ? next : 'status')}
              options={SORTS}
            />
            <p className={styles.meta}>
              POA הוא הסיכוי שהנעדר באזור, לפי מפת ההסתברות עד עכשיו. אזורים חופפים סופרים את אותם תאים, ולכן הסכום יכול
              לעבור 100%.
            </p>
          </>
        )}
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
          {(rows) => (
            <PolygonList
              rows={rows}
              phone={phone}
              onOpen={onOpen}
              actions={actions}
              priorities={priorities}
              selection={actions ? selection : undefined}
            />
          )}
        </ListState>
      </div>
    </section>
  );
}
