import type { MissionPolygon, Participant } from '@trace/schemas';
import styles from './SearchersPage.module.css';
import { Button } from '../../components/Button';
import { PageHeader } from './PageHeader';
import { SearcherFilters } from './SearcherFilters';
import { SearcherTable } from './SearcherTable';
import { useSearcherList } from './useSearcherList';
import { ListState } from '../../components/ListState';
import type { AssignmentAdvice } from '../../mission/assignmentAdvice';
import { useSelection } from '../../hooks/useSelection';
import { useVirtualRows } from '../../hooks/useVirtualRows';

/** The height of a searcher row (name, phone and profile), until it is measured. */
const ROW_ESTIMATE = 80;

export interface SearchersPageProps {
  /** `undefined` while loading. */
  participants: Participant[] | undefined;
  polygons: MissionPolygon[];
  /** The searchers outside the polygon they are searching in (UC-S04): marked in their row. */
  outside?: ReadonlySet<string>;
  /** The searchers with an active SOS: listed first, and no search or filter hides them. */
  sos?: ReadonlySet<string>;
  /** The mission ended: everyone has ended their activity, and the page lists who took part. */
  missionEnded?: boolean;
  loadFailed: boolean;
  onRetry: () => void;
  /** Opens a searcher's panel over the map (UC-C10, wireframe Cd09). */
  onOpen?: (participantId: string) => void;
  /** Centers the map on a searcher and opens them there. */
  onShowOnMap?: (participantId: string) => void;
  /** Assigns or moves a searcher (UC-C09). Without it, offline or once the mission ended, the menu is disabled. */
  onAssign?: (participantId: string, polygonId: string) => void;
  /** Takes a searcher off their polygon (decision 136). Without it the menu item is left out. */
  onUnassign?: (participantId: string) => void;
  /** Ends a searcher's participation (UC-C18), after the commander confirms. Without it the action is disabled. */
  onEnd?: (participantId: string) => void;
  /** An assignment is being saved: the menus wait, so two quick choices cannot land out of order. */
  assigning?: boolean;
  /** The last assignment failed, in words. */
  assignError?: string | null;
  /** How the profiles suit the areas, to sort the areas of an assignment and say why (UC-C26). */
  advice?: AssignmentAdvice;
  /** Asks for a proposed assignment of the marked searchers (UC-C32). Without it there is nothing to mark. */
  onSmartAssign?: (participantIds: ReadonlySet<string>) => void;
  /** False while what the assignment is made from still loads: the button waits. */
  smartReady?: boolean;
}

const NOBODY: ReadonlySet<string> = new Set();

/**
 * The searcher pool (UC-C08, wireframe Cd08): everyone in the mission, those searching first unless sorted otherwise, with name, phone, state, polygon
 * and the state of their device. A row opens the searcher. A searcher who joins appears without a refresh (`participant.joined`).
 */
export function SearchersPage({
  participants,
  polygons,
  outside = NOBODY,
  sos = NOBODY,
  missionEnded = false,
  loadFailed,
  onRetry,
  onOpen,
  onShowOnMap,
  onAssign,
  onUnassign,
  onEnd,
  assigning = false,
  assignError,
  advice,
  onSmartAssign,
  smartReady = true,
}: SearchersPageProps) {
  const inMission = participants?.filter((p) => missionEnded || p.status !== 'ended');
  const alerts = { sos, outside };
  const list = useSearcherList(inMission, polygons, alerts, missionEnded);
  const shown = list.visible;
  // As on the areas page: only the listed searchers count, so a filtered-out one is never sent along unseen.
  const selection = useSelection(shown?.map((p) => p.id) ?? []);
  const marking = onSmartAssign && !missionEnded ? selection : undefined;
  const { attach, ...virtual } = useVirtualRows({
    keys: shown?.map((p) => p.id) ?? [],
    estimate: ROW_ESTIMATE,
    resetKey: JSON.stringify([list.query, list.sort, list.ascending, list.filters]),
  });

  return (
    <section className={styles.panel} aria-label="מאגר מחפשים">
      <PageHeader
        inMission={inMission}
        list={list}
        missionEnded={missionEnded}
        selection={marking}
        onSmartAssign={onSmartAssign}
        smartReady={smartReady}
      />

      {assignError && (
        <p className={styles.error} role="alert">
          {assignError}
        </p>
      )}

      <div className={styles.content}>
        <SearcherFilters list={list} polygons={polygons} missionEnded={missionEnded} />
        <div ref={attach} className={styles.body} data-virtual-scroll>
          <ListState
            items={inMission}
            loadFailed={loadFailed}
            onRetry={onRetry}
            className={styles.empty}
            text={{
              failed: 'לא ניתן לטעון מחפשים מהשרת.',
              loading: 'טוען מחפשים…',
              empty: missionEnded ? 'לא השתתפו מחפשים במסע.' : 'עוד לא הצטרפו מחפשים. שתפו את קוד ההצטרפות.',
            }}
          >
            {() =>
              shown?.length === 0 ? (
                <div className={styles.empty}>
                  <p>אין מחפשים שמתאימים לחיפוש ולסינון.</p>
                  <Button size="sm" onPress={list.clear}>
                    נקה
                  </Button>
                </div>
              ) : (
                <SearcherTable
                  searchers={shown ?? []}
                  virtual={virtual}
                  polygons={polygons}
                  alerts={alerts}
                  advice={advice}
                  selection={marking}
                  onOpen={onOpen}
                  onShowOnMap={onShowOnMap}
                  onAssign={assigning ? undefined : onAssign}
                  onUnassign={assigning ? undefined : onUnassign}
                  onEnd={assigning ? undefined : onEnd}
                />
              )
            }
          </ListState>
        </div>
      </div>
    </section>
  );
}
