import { isActiveInPolygon } from '@trace/domain';
import { isValidPolygon } from '@trace/geo';
import type { ReactNode } from 'react';
import type { LkpPoint, Mission, Participant, Sighting } from '@trace/schemas';
import styles from '../App.module.css';
import { BoundaryEditBar } from '../../mission/BoundaryEditBar';
import { LkpPanel } from '../../mission/LkpPanel';
import { PolygonInspector } from '../../mission/PolygonInspector';
import { ScanRoutesPanel, type ScanRoutesPlan } from '../../mission/ScanRoutesPanel';
import { usePolygonPriorities } from '../../mission/polygonPriority';
import { suitedSection } from '../../mission/SuitedSearchers/suitedSection';
import { useAssignmentAdvice } from '../../mission/assignmentAdvice/useAssignmentAdvice';
import { RecommendedAreaPanel } from '../../mission/RecommendedAreaPanel';
import type { useRecommendedAreaFlow } from './useRecommendedAreaFlow';
import type { usePolygonEdit } from './usePolygonEdit';
import type { useSightingPanel } from './useSightingPanel';

interface WorkspacePanelsProps {
  mission: Mission;
  participants: Participant[];
  polygon: ReturnType<typeof usePolygonEdit>;
  /** The recommended-area proposal (UC-C25), open or not. */
  recommended: ReturnType<typeof useRecommendedAreaFlow>;
  /** The selected polygon's scan routes (#605). */
  scanRoutes: ScanRoutesPlan;
  sighting: ReturnType<typeof useSightingPanel>;
  /** Undefined until loaded; the panel shows loading or the failure. */
  sightings: Sighting[] | undefined;
  /** The LKP history, newest first. */
  lkps: LkpPoint[] | undefined;
  sightingsLoading: boolean;
  sightingsFailed: boolean;
  onRetrySightings: () => void;
  canEditPolygons: boolean;
  canChangeSightings: boolean;
  offline: boolean;
  /** The summary of an ended mission: it shows while nothing else holds the slot. */
  summary?: ReactNode;
  /** A searcher's panel is open and holds the slot. */
  searcherOpen: boolean;
  onClosePolygon: () => void;
  onShowPoint: (id: string) => void;
  onToggleAddSighting: () => void;
}

/**
 * What floats on the mission map beside the rally point panel. The end-side slot holds one panel: the polygon
 * Inspector, or the LKP and sightings panel while no polygon is selected. Editing a boundary replaces both with its bar.
 */
export function WorkspacePanels({
  mission,
  participants,
  polygon,
  recommended,
  scanRoutes,
  sighting,
  sightings,
  lkps,
  sightingsLoading,
  sightingsFailed,
  onRetrySightings,
  canEditPolygons,
  canChangeSightings,
  offline,
  summary,
  searcherOpen,
  onClosePolygon,
  onShowPoint,
  onToggleAddSighting,
}: WorkspacePanelsProps) {
  const { selected, edit } = polygon;
  const priorities = usePolygonPriorities(mission.id, selected ? [selected] : undefined);
  const advice = useAssignmentAdvice(mission.id, polygon.polygons, participants, canEditPolygons);

  if (edit && selected) {
    return (
      <div className={styles.editBar}>
        <BoundaryEditBar
          name={selected.name}
          outside={polygon.outside}
          invalid={!isValidPolygon(edit.draft)}
          busy={polygon.busy}
          offline={offline}
          error={polygon.error}
          onCancel={polygon.cancelBoundaryEdit}
          onSave={polygon.saveBoundary}
        />
      </div>
    );
  }

  if (recommended.open && !selected) {
    return (
      <div className={styles.editBar}>
        <RecommendedAreaPanel
          levels={recommended.levels}
          level={recommended.level}
          onLevel={recommended.setLevel}
          pieces={recommended.pieces}
          index={recommended.index}
          onIndex={recommended.setIndex}
          busy={polygon.busy}
          offline={offline}
          error={polygon.error}
          onSave={recommended.save}
          onClose={recommended.close}
        />
      </div>
    );
  }

  if (selected) {
    const assigned = participants.filter((p) => isActiveInPolygon(p, selected.id));
    return (
      <div className={`${styles.inspector} ${styles.scrolling}`}>
        <PolygonInspector
          key={selected.id}
          polygon={selected}
          assigned={assigned}
          canEdit={canEditPolygons}
          busy={polygon.busy}
          error={polygon.error}
          onClose={onClosePolygon}
          onRename={polygon.rename}
          onEditBoundary={polygon.startBoundaryEdit}
          onDelete={polygon.remove}
          onSetStatus={polygon.setStatus}
          priority={priorities.get(selected.id)}
          suited={suitedSection(advice, participants, selected, canEditPolygons)}
        >
          {(canEditPolygons || scanRoutes.saved?.approvedAt) && (
            <ScanRoutesPanel plan={scanRoutes} assigned={assigned} canEdit={canEditPolygons} />
          )}
        </PolygonInspector>
      </div>
    );
  }

  return (
    <>
      {sighting.open && !edit && (
        <div className={`${styles.inspector} ${styles.scrolling}`}>
          <LkpPanel
            mission={mission}
            lkps={lkps}
            sightings={sightings}
            loading={sightingsLoading}
            loadFailed={sightingsFailed}
            canChange={canChangeSightings}
            busy={sighting.busy}
            error={sighting.error}
            selectedSightingId={sighting.selectedId}
            adding={sighting.adding}
            onRetry={onRetrySightings}
            onStartAdd={onToggleAddSighting}
            onCancelAdd={sighting.cancelAdd}
            onEdit={sighting.clearError}
            onSubmit={sighting.submit}
            onDecide={sighting.decide}
            onIncludeInHeatmap={sighting.includeInHeatmap}
            onShowPoint={onShowPoint}
            onClose={sighting.close}
          />
        </div>
      )}
      {!sighting.open && !searcherOpen && summary}
      {polygon.error && (
        <p className={styles.notice} role="alert">
          {polygon.error}
        </p>
      )}
    </>
  );
}
