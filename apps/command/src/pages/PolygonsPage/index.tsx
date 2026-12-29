import type { MissionPolygon, Participant } from '@trace/schemas';
import { ListState } from '../../components/ListState';
import { polygonRoster } from '../../mission/polygonRoster';
import { PolygonList } from './PolygonList';
import { useSelection } from './useSelection';
import type { PolygonRowActions } from './RowActions';
import { SelectField } from '../../components/SelectField';
import { sortByPriority, type PolygonPriority, type PolygonSort } from '../../mission/polygonPriority';
import { useState } from 'react';
import type { AreaAssignment } from './AssignSearcher';
import type { NewAreaActions } from './NewAreaMenu';
import { PageHeader } from './PageHeader';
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
  /** Assigns a searcher from an area's row; missing once the mission ended. */
  assignment?: AreaAssignment;
  /** Starts a new area on the map; missing once the mission ended. */
  newArea?: NewAreaActions;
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
  assignment,
  newArea,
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
      <PageHeader rows={rows} selection={selection} actions={actions} newArea={newArea} phone={phone} />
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
            empty: newArea?.onDraw ? 'עוד אין אזורי חיפוש. הוסיפו אחד ב״אזור חדש״.' : 'אין אזורי חיפוש.',
          }}
        >
          {(rows) => (
            <PolygonList
              rows={rows}
              phone={phone}
              onOpen={onOpen}
              actions={actions}
              assignment={assignment}
              priorities={priorities}
              selection={actions ? selection : undefined}
            />
          )}
        </ListState>
      </div>
    </section>
  );
}
