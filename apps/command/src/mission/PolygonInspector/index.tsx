import { polygonDisplayStatus } from '@trace/domain';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { MissionPolygon, Participant } from '@trace/schemas';
import { Button } from '../../components/Button';
import { POLYGON_STATUS_LABEL, PolygonMark } from '../PolygonMark';
import { hasOpenTask } from '../polygonRoster';
import { countOf } from '../../plural';
import { PanelHead } from '../../components/PanelHead';
import { PanelTabs } from '../../components/PanelTabs';
import { RenameIcon } from '../../components/icons';
import { Tip } from '../../components/Tip';
import { Facts } from './Facts';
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
  const [renaming, setRenaming] = useState(false);

  // Opening a polygon (from the map or "הצג במפה") moves focus into its panel, so the keyboard continues there.
  useEffect(() => {
    panelRef.current?.focus();
  }, []);

  return (
    <section ref={panelRef} tabIndex={-1} className={styles.panel} aria-label={polygon.name}>
      <PanelHead
        lead={<PolygonMark status={status} geometry={polygon.geometry} />}
        title={polygon.name}
        titleAction={
          canEdit && (
            <Tip label="שנה את השם">
              <Button
                variant="icon"
                aria-label="שנה את השם"
                aria-expanded={renaming}
                onPress={() => setRenaming(!renaming)}
              >
                <RenameIcon />
              </Button>
            </Tip>
          )
        }
        subtitle={`${POLYGON_STATUS_LABEL[status]}, ${countOf(assigned.length, 'מחפש אחד', 'מחפשים')}`}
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
        onClose={onClose}
      />
      {renaming && (
        <div className={styles.rename}>
          <NameField
            name={polygon.name}
            disabled={!canEdit || busy}
            onRename={onRename}
            onDismiss={() => setRenaming(false)}
            autoFocus
          />
        </div>
      )}
      <PanelTabs
        label="פרטי האזור"
        tabs={[
          { id: 'facts', label: 'פרטים', content: <Facts polygon={polygon} priority={priority} /> },
          {
            id: 'searchers',
            label: `מחפשים (${assigned.length})`,
            content: (
              <>
                {assigned.length > 0 ? (
                  <AssignedList assigned={assigned} onUnassign={onUnassign} busy={unassigning} />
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
