import { canChangePolygons } from '@trace/domain';
import type { Mission, MissionPolygon } from '@trace/schemas';
import { statusErrorMessage } from '../../../mission/errorMessage';
import { usePolygonMutations } from '../../../mission/missionQueries';
import type { PolygonRowActions } from '../../../pages/PolygonsPage/RowActions';

/**
 * The actions in the search areas page's rows (UC-C06, UC-C07): Completed or back to Active and delete run here,
 * editing a boundary opens the map. None once the mission ended; all wait while offline or while a change is saved.
 */
export function usePolygonRowActions(
  mission: Mission,
  operational: boolean,
  onEditBoundary: (polygon: MissionPolygon) => void,
): { actions: PolygonRowActions | undefined; error: string | null } {
  const { setStatus, remove } = usePolygonMutations(mission.id);
  const failed = [setStatus, remove].find((m) => m.isError);
  // Only one change at a time: the other one's old failure gives way to the new attempt.
  const resetAll = () => {
    setStatus.reset();
    remove.reset();
  };

  const actions: PolygonRowActions | undefined = canChangePolygons(mission.status)
    ? {
        disabled: !operational || setStatus.isPending || remove.isPending,
        onSetStatus: (polygon, status, confirmed) => {
          resetAll();
          setStatus.mutate({
            polygonId: polygon.id,
            status,
            confirmActiveSearchers: confirmed,
            restartSearchers: false,
          });
        },
        onEditBoundary,
        onDelete: (polygon) => {
          resetAll();
          remove.mutate(polygon.id);
        },
      }
    : undefined;

  return { actions, error: failed ? statusErrorMessage(failed.error) : null };
}
