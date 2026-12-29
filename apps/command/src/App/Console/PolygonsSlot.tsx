import { canChangePolygons, isMissionEnded } from '@trace/domain';
import type { Mission, MissionPolygon } from '@trace/schemas';
import { useAssignmentAdvice } from '../../mission/assignmentAdvice/useAssignmentAdvice';
import { useProbability } from '../../mission/missionQueries';
import { hasZones } from '../../mission/smartSplit';
import { useSearcherActions } from '../../mission/useSearcherActions';
import { PolygonsPage } from '../../pages/PolygonsPage';
import type { ConsoleNav } from './useConsoleNav';
import type { MissionData } from './useMissionData';
import { usePolygonPriorities } from '../../mission/polygonPriority';
import { usePolygonRowActions } from './usePolygonRowActions';

interface PolygonsSlotProps {
  mission: Mission;
  /** Connected, and the mission is live: the rows' actions can run. */
  operational: boolean;
  data: MissionData;
  nav: ConsoleNav;
  onOpen: (polygon: MissionPolygon) => void;
  phone?: boolean;
}

/** The search areas page with the mission's polygons, searchers, assignment, row actions and new areas; a failure of either list reloads both. */
export function PolygonsSlot({ mission, operational, data, nav, onOpen, phone }: PolygonsSlotProps) {
  const searchers = useSearcherActions(mission, operational);
  const { actions, error, reset } = usePolygonRowActions(
    mission,
    operational,
    (polygon) => {
      // The map opens on the polygon, then starts editing its boundary.
      onOpen(polygon);
      nav.openPolygonBoundary(polygon.id);
    },
    // One failure at a time: a row action clears what the last assignment said, and the other way round.
    searchers.reset,
  );
  const priorities = usePolygonPriorities(mission.id, data.polygons.data);
  const ended = isMissionEnded(mission.status);
  const advice = useAssignmentAdvice(mission.id, data.polygons.data, data.participants.data, !ended);
  const hasMap = hasZones(useProbability(mission.id).data);
  return (
    <PolygonsPage
      polygons={data.polygons.data}
      participants={data.participants.data}
      loadFailed={data.polygons.isError || data.participants.isError}
      onRetry={() => {
        void data.polygons.refetch();
        void data.participants.refetch();
      }}
      onOpen={onOpen}
      actions={actions}
      actionError={searchers.assignError ?? error}
      assignment={
        ended
          ? undefined
          : {
              onAssign:
                searchers.assigning || !searchers.onAssign
                  ? undefined
                  : (participantId, polygonId) => {
                      reset();
                      searchers.onAssign?.(participantId, polygonId);
                    },
              participants: data.participants.data ?? [],
              polygons: data.polygons.data ?? [],
              advice,
            }
      }
      newArea={
        // Areas change only in an active mission (UC-C06); a paused one still assigns.
        !canChangePolygons(mission.status)
          ? undefined
          : {
              onDraw: operational ? () => nav.openNewArea('draw') : undefined,
              onDivide: operational && hasMap ? () => nav.openNewArea('divide') : undefined,
            }
      }
      phone={phone}
      priorities={priorities}
    />
  );
}
