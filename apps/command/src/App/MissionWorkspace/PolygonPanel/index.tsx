import { isActiveInPolygon } from '@trace/domain';
import type { Mission, MissionPolygon, Participant } from '@trace/schemas';
import styles from '../../App.module.css';
import { useAssignmentAdvice } from '../../../mission/assignmentAdvice/useAssignmentAdvice';
import { useMovePlan } from './useMovePlan';
import { PolygonInspector } from '../../../mission/PolygonInspector';
import { usePolygonPriorities } from '../../../mission/polygonPriority';
import { ScanRoutesPanel, type ScanRoutesPlan } from '../../../mission/ScanRoutesPanel';
import { useStaleAreas } from '../../../mission/staleAreas';
import { suitedSection } from '../../../mission/SuitedSearchers/suitedSection';
import { useSearcherActions } from '../../../mission/useSearcherActions';
import type { usePolygonEdit } from '../usePolygonEdit';

interface PolygonPanelProps {
  mission: Mission;
  selected: MissionPolygon;
  participants: Participant[];
  polygon: ReturnType<typeof usePolygonEdit>;
  scanRoutes: ScanRoutesPlan;
  canEditPolygons: boolean;
  offline: boolean;
  onClose: () => void;
}

/** The selected polygon's Inspector in the end-side slot of the map. */
export function PolygonPanel({
  mission,
  selected,
  participants,
  polygon,
  scanRoutes,
  canEditPolygons,
  offline,
  onClose,
}: PolygonPanelProps) {
  const priorities = usePolygonPriorities(mission.id, [selected]);
  const stale = useStaleAreas(mission.id, mission.status === 'active' ? polygon.polygons : undefined).get(selected.id);
  const advice = useAssignmentAdvice(mission.id, polygon.polygons, participants, canEditPolygons);
  const searchers = useSearcherActions(mission, !offline);
  const assigned = participants.filter((p) => isActiveInPolygon(p, selected.id));
  const moves = useMovePlan({
    polygon: selected,
    polygons: polygon.polygons,
    assigned,
    canEdit: searchers.onAssign !== undefined,
  });
  return (
    <div className={`${styles.inspector} ${styles.scrolling}`}>
      <PolygonInspector
        key={selected.id}
        polygon={selected}
        assigned={assigned}
        canEdit={canEditPolygons}
        busy={polygon.busy}
        error={searchers.assignError ?? polygon.error}
        onClose={onClose}
        onRename={polygon.rename}
        onEditBoundary={polygon.startBoundaryEdit}
        onDelete={polygon.remove}
        onUnassign={searchers.onUnassign}
        unassigning={searchers.assigning}
        onSetStatus={polygon.setStatus}
        moves={moves}
        priority={priorities.get(selected.id)}
        stale={stale}
        suited={suitedSection(advice, participants, selected, canEditPolygons)}
      >
        {(canEditPolygons || scanRoutes.saved?.approvedAt) && (
          <ScanRoutesPanel plan={scanRoutes} assigned={assigned} canEdit={canEditPolygons} />
        )}
      </PolygonInspector>
    </div>
  );
}
