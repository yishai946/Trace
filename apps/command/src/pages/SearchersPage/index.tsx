import { Fragment } from 'react';
import { countOf } from '../../plural';
import type { MissionPolygon, Participant } from '@trace/schemas';
import styles from './SearchersPage.module.css';
import { SearcherRow } from './SearcherRow';
import { ListState } from '../../components/ListState';
import type { AssignmentAdvice } from '../../mission/assignmentAdvice';
import { isSearching } from '../../mission/participantStatus';
import { SpacerRow } from '../../components/SpacerRow';
import { useVirtualRows } from '../../hooks/useVirtualRows';

/** The height of a searcher row (name, phone and profile), until it is measured. */
const ROW_ESTIMATE = 80;

export interface SearchersPageProps {
  /** `undefined` while loading. */
  participants: Participant[] | undefined;
  polygons: MissionPolygon[];
  /** The searchers outside the polygon they are searching in (UC-S04): marked in their row. */
  outside?: ReadonlySet<string>;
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
}

/**
 * Those searching right now first (their device state is what the commander watches), then waiting searchers, the
 * candidates for assignment (UC-C08 step 3), then assigned, paused and finished ones.
 */
const GROUP: Record<string, number> = { ready: 2, finished: 2, paused: 3 };
const groupOf = (p: Participant) => {
  if (isSearching(p)) return 0;
  return p.status === 'available' ? 1 : (GROUP[p.taskStatus ?? 'ready'] ?? 2);
};

/**
 * The searcher pool (UC-C08, wireframe Cd08): everyone in the mission, those searching first, with name, phone, state, polygon
 * and the state of their device. A row opens the searcher. A searcher who joins appears without a refresh (`participant.joined`).
 */
export function SearchersPage({
  participants,
  polygons,
  outside,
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
}: SearchersPageProps) {
  const inMission = participants
    ?.filter((p) => missionEnded || p.status !== 'ended')
    .sort((a, b) => groupOf(a) - groupOf(b) || a.callsign - b.callsign);
  const waiting = inMission?.filter((p) => p.status === 'available').length ?? 0;
  const { attach, rows, after, rowCount } = useVirtualRows({
    keys: inMission?.map((p) => p.id) ?? [],
    estimate: ROW_ESTIMATE,
  });
  const polygonName = (id: string | null) => polygons.find((p) => p.id === id)?.name ?? '—';

  return (
    <section className={styles.panel} aria-label="מאגר מחפשים">
      <div className={styles.section}>
        <h1 className={styles.title}>מאגר מחפשים</h1>
        {inMission && (
          <span className={styles.meta}>
            {missionEnded
              ? countOf(inMission.length, 'מחפש אחד השתתף', 'השתתפו')
              : `${countOf(inMission.length, 'מחפש אחד במסע', 'במסע')}, ${countOf(waiting, 'אחד ממתין לשיבוץ', 'ממתינים לשיבוץ')}`}
          </span>
        )}
      </div>

      {assignError && (
        <p className={styles.error} role="alert">
          {assignError}
        </p>
      )}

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
          {(inMission) => (
            <table className={styles.table} aria-rowcount={rowCount}>
              <thead>
                <tr>
                  <th scope="col">מחפש</th>
                  <th scope="col">סטטוס</th>
                  <th scope="col">פוליגון</th>
                  <th scope="col">מצב מכשיר</th>
                  <th scope="col">
                    <span className={styles.srOnly}>פעולות</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ index, gap, props }) => {
                  const p = inMission[index];
                  return (
                    p && (
                      <Fragment key={p.id}>
                        <SpacerRow height={gap} columns={5} />
                        <SearcherRow
                          rowProps={props}
                          participant={p}
                          polygonName={polygonName(p.polygonId)}
                          polygons={polygons}
                          advice={advice}
                          outside={outside?.has(p.id)}
                          onOpen={onOpen}
                          onShowOnMap={onShowOnMap}
                          onAssign={assigning ? undefined : onAssign}
                          onUnassign={assigning ? undefined : onUnassign}
                          onEnd={assigning ? undefined : onEnd}
                        />
                      </Fragment>
                    )
                  );
                })}
                <SpacerRow height={after} columns={5} />
              </tbody>
            </table>
          )}
        </ListState>
      </div>
    </section>
  );
}
