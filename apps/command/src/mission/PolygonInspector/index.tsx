import { polygonDisplayStatus } from '@trace/domain';
import { useEffect, useRef, type ReactNode } from 'react';
import type { MissionPolygon, Participant } from '@trace/schemas';
import { POLYGON_STATUS_LABEL, PolygonMark } from '../PolygonMark';
import { hasOpenTask } from '../polygonRoster';
import { countOf } from '../../plural';
import { PanelHead } from '../../components/PanelHead';
import { PanelTabs } from '../../components/PanelTabs';
import { Facts } from './Facts';
import type { PolygonPriority } from '../polygonPriority';
import type { StaleArea } from '../staleAreas';
import styles from './PolygonInspector.module.css';
import { AssignedList } from './AssignedList';
import { PolygonName } from './PolygonName';
import { PolygonActions } from './PolygonActions';

/** The panel scrolls, so an error under the actions can fall below its edge. */
const showError = (element: HTMLParagraphElement | null) => element?.scrollIntoView?.({ block: 'nearest' });

interface PolygonInspectorProps {
  polygon: MissionPolygon;
  /** Searchers assigned to this polygon. */
  assigned: Participant[];
  /** False when the mission is not active: the polygon is read-only. */
  canEdit: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onRename: (name: string) => void;
  onEditBoundary: () => void;
  onDelete: () => void;
  /** Takes an assigned searcher off the polygon (decision 136); without it there is no button. */
  onUnassign?: (participantId: string) => void;
  /** A removal is on its way to the server. */
  unassigning?: boolean;
  /** Completed or back to Active; `confirmed` once the commander accepted the active-searchers warning. */
  onSetStatus: (status: 'active' | 'completed', confirmed: boolean, restartSearchers?: boolean) => void;
  /** What the polygon holds of the probability map; missing while there is no map (UC-C25). */
  priority?: PolygonPriority;
  /** The latest map left the polygon behind (decision 134, follow-up). */
  stale?: StaleArea;
  /** A section under the facts: the waiting searchers who suit the polygon (UC-C26). */
  suited?: ReactNode;
  /** Moving several searchers with their confirmation (decision 140): the way to ask, and each one's waiting line. */
  moves?: { action: ReactNode; note: (participant: Participant) => ReactNode };
  /** A section under the facts: the polygon's scan routes. */
  children?: ReactNode;
}

/** Trace Console Inspector for a selected polygon (Cd07): name, coverage, assigned searchers and actions. */
export function PolygonInspector({
  polygon,
  assigned,
  canEdit,
  busy,
  error,
  onClose,
  onRename,
  onEditBoundary,
  onDelete,
  onUnassign,
  unassigning,
  onSetStatus,
  priority,
  stale,
  suited,
  moves,
  children,
}: PolygonInspectorProps) {
  const status = polygonDisplayStatus(polygon.status, assigned.length);
  const panelRef = useRef<HTMLElement>(null);

  // Opening a polygon (from the map or "הצג במפה") moves focus into its panel, so the keyboard continues there.
  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  return (
    <section ref={panelRef} tabIndex={-1} className={styles.panel} aria-label={polygon.name}>
      <PanelHead
        lead={<PolygonMark status={status} geometry={polygon.geometry} />}
        title={
          <PolygonName name={polygon.name} canEdit={canEdit} busy={busy} failed={error !== null} onRename={onRename} />
        }
        subtitle={`${POLYGON_STATUS_LABEL[status]}, ${countOf(assigned.length, 'מחפש אחד', 'מחפשים')}`}
        onClose={onClose}
      />
      <PanelTabs
        label="פרטי האזור"
        actions={
          canEdit && (
            <>
              <PolygonActions
                polygonName={polygon.name}
                status={status}
                coverage={polygon.coverage}
                activeSearchers={polygon.activeSearchers}
                openTasks={assigned.filter(hasOpenTask).length}
                finishedSearchers={assigned.filter((p) => p.taskStatus === 'finished').length}
                busy={busy}
                onEditBoundary={onEditBoundary}
                onDelete={onDelete}
                onSetStatus={onSetStatus}
              />
              {error && (
                <p key={error} ref={showError} role="alert" className={`${styles.error} ${styles.below}`}>
                  {error}
                </p>
              )}
            </>
          )
        }
        tabs={[
          { id: 'facts', label: 'פרטים', content: <Facts polygon={polygon} priority={priority} stale={stale} /> },
          {
            id: 'searchers',
            label: `מחפשים (${assigned.length})`,
            content: (
              <>
                {assigned.length > 0 ? (
                  <>
                    <AssignedList assigned={assigned} onUnassign={onUnassign} busy={unassigning} note={moves?.note} />
                    {moves?.action}
                  </>
                ) : (
                  <p className={styles.hint}>אין מחפשים באזור.</p>
                )}
                {suited}
              </>
            ),
          },
          ...(children ? [{ id: 'routes', label: 'מסלולי סריקה', content: children }] : []),
        ]}
      />
    </section>
  );
}
