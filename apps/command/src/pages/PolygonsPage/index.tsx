import type { MissionPolygon, Participant } from '@trace/schemas';
import { Button } from '../../components/Button';
import { ListState } from '../../components/ListState';
import { polygonRoster } from '../../mission/polygonRoster';
import { PolygonList } from './PolygonList';
import { useSelection } from '../../hooks/useSelection';
import { useVirtualRows } from '../../hooks/useVirtualRows';
import type { PolygonRowActions } from './RowActions';
import type { PolygonPriority } from '../../mission/polygonPriority';
import { AreaFilters } from './AreaFilters';
import { useAreaList } from './useAreaList';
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

/** The height of a table row and of a phone card, until each is measured. */
const ROW_ESTIMATE = 53;
const CARD_ESTIMATE = 240;

/** The search areas (UC-C06, UC-C07): every polygon with its coverage, who searches it now and who is assigned. */
const NO_PRIORITIES: ReadonlyMap<string, PolygonPriority> = new Map();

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
  const hasMap = priorities.size > 0;
  const roster = polygons && participants ? polygonRoster(polygons, participants) : undefined;
  const list = useAreaList(roster, priorities);
  const rows = list.visible;
  // Only what is listed can be marked, so a group delete never touches an area the filters hide.
  const ids = rows?.map((row) => row.polygon.id) ?? [];
  const selection = useSelection(ids);
  const { attach, ...virtual } = useVirtualRows({
    keys: ids,
    estimate: phone ? CARD_ESTIMATE : ROW_ESTIMATE,
    resetKey: JSON.stringify([list.query, list.sort, list.ascending, list.filters]),
  });
  return (
    <section className={styles.panel} data-phone={phone || undefined} aria-label="אזורי חיפוש">
      <PageHeader
        rows={rows}
        total={roster?.length}
        selection={selection}
        actions={actions}
        newArea={newArea}
        phone={phone}
        list={list}
        hasMap={hasMap}
      />
      <div className={styles.content}>
        <AreaFilters list={list} hasMap={hasMap} />
        <div ref={attach} className={styles.body} data-virtual-scroll>
          {actionError && (
            <p role="alert" className={styles.error}>
              {actionError}
            </p>
          )}
          <ListState
            items={roster}
            loadFailed={loadFailed}
            onRetry={onRetry}
            className={styles.empty}
            text={{
              failed: 'לא ניתן לטעון אזורי חיפוש מהשרת.',
              loading: 'טוען אזורי חיפוש…',
              empty: newArea?.onDraw ? 'עוד אין אזורי חיפוש. הוסיפו אחד ב״אזור חדש״.' : 'אין אזורי חיפוש.',
            }}
          >
            {() =>
              rows?.length === 0 ? (
                <div className={styles.empty}>
                  <p>אין אזורים שמתאימים לחיפוש ולסינון.</p>
                  <Button size="sm" onPress={list.clear}>
                    נקה
                  </Button>
                </div>
              ) : (
                <PolygonList
                  rows={rows ?? []}
                  virtual={virtual}
                  phone={phone}
                  onOpen={onOpen}
                  actions={actions}
                  assignment={assignment}
                  priorities={priorities}
                  selection={actions ? selection : undefined}
                />
              )
            }
          </ListState>
        </div>
      </div>
    </section>
  );
}
