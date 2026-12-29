import { polygonDisplayStatus } from '@trace/domain';
import { useEffect, useRef, type ReactNode } from 'react';
import type { MissionPolygon, Participant } from '@trace/schemas';
import { Button } from '../../components/Button';
import { POLYGON_STATUS_LABEL, PolygonMark } from '../PolygonMark';
import { hasOpenTask } from '../polygonRoster';
import { countOf } from '../../plural';
import { percentOf } from '../../map/probability/percent';
import type { PolygonPriority } from '../polygonPriority';
import styles from './PolygonInspector.module.css';
import { AssignedList } from './AssignedList';
import { NameField } from './NameField';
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
  /** A section under the facts: the waiting searchers who suit the polygon (UC-C26). */
  suited?: ReactNode;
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
  suited,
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
      <div className={`${styles.section} ${styles.head}`}>
        <PolygonMark status={status} geometry={polygon.geometry} />
        <div className={styles.titles}>
          <div className={styles.name}>{polygon.name}</div>
          <div className={styles.sub}>
            {POLYGON_STATUS_LABEL[status]}, {countOf(assigned.length, 'מחפש אחד', 'מחפשים')}
          </div>
        </div>
        <Button variant="icon" aria-label="סגור" onPress={onClose}>
          ×
        </Button>
      </div>

      <div className={styles.section}>
        <NameField name={polygon.name} disabled={!canEdit || busy} onRename={onRename} />
      </div>

      <div className={styles.section}>
        <dl className={styles.facts}>
          <div>
            <dt>כיסוי שטח האזור</dt>
            <dd>{polygon.coverage === null ? 'טרם חושב' : `${Math.round(polygon.coverage)}%`}</dd>
          </div>
          {priority && (
            <>
              <div>
                <dt>הסתברות התחלתית (POA)</dt>
                <dd>{percentOf(priority.initial)}</dd>
              </div>
              <div>
                <dt>הסתברות עכשיו (POA)</dt>
                <dd>{percentOf(priority.current)}</dd>
              </div>
              <div>
                <dt>צפיפות</dt>
                <dd>{percentOf(priority.density)} לקמ״ר</dd>
              </div>
            </>
          )}
          <div>
            <dt>מחפשים פעילים</dt>
            <dd>{polygon.activeSearchers}</dd>
          </div>
        </dl>
        {assigned.length > 0 && <AssignedList assigned={assigned} onUnassign={onUnassign} busy={unassigning} />}
      </div>

      {suited && <div className={styles.section}>{suited}</div>}

      {children && <div className={styles.section}>{children}</div>}

      {canEdit && (
        <div className={`${styles.section} ${styles.actions}`}>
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
            <p key={error} ref={showError} role="alert" className={styles.error}>
              {error}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
