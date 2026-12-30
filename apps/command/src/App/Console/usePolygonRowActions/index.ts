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
  /** Another action on the page whose failure a new row action replaces. */
  onStart?: () => void,
): { actions: PolygonRowActions | undefined; error: string | null; reset: () => void } {
  const { setStatus, remove, removeMany } = usePolygonMutations(mission.id);
  const failed = [setStatus, remove, removeMany].find((m) => m.isError);
  // Only one change at a time: the other one's old failure gives way to the new attempt.
  const resetAll = () => {
    setStatus.reset();
    remove.reset();
    removeMany.reset();
  };
  const start = () => {
    resetAll();
    onStart?.();
  };

  const actions: PolygonRowActions | undefined = canChangePolygons(mission.status)
    ? {
        disabled: !operational || setStatus.isPending || remove.isPending || removeMany.isPending,
        onSetStatus: (polygon, status, confirmed) => {
          start();
          setStatus.mutate({
            polygonId: polygon.id,
            status,
            confirmActiveSearchers: confirmed,
            restartSearchers: false,
          });
        },
        onEditBoundary,
        onDelete: (polygon) => {
          start();
          remove.mutate(polygon.id);
        },
        onDeleteMany: (polygonIds) => {
          start();
          removeMany.mutate(polygonIds);
        },
      }
    : undefined;

  // Searchers can join an area between the confirmation and the delete.
  const kept = removeMany.data?.keptIds.length ?? 0;
  const keptMessage =
    kept === 0
      ? null
      : kept === 1
        ? 'אזור אחד לא נמחק, כי יש בו מחפשים פעילים.'
        : `${kept} אזורים לא נמחקו, כי יש בהם מחפשים פעילים.`;
  return { actions, error: failed ? statusErrorMessage(failed.error) : keptMessage, reset: resetAll };
}
