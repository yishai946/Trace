import type { MissionPolygon, Participant } from '@trace/schemas';
import { useCancelMove, useMoves } from '../../../mission/missionQueries';
import { MoveSearchers } from '../../../mission/MoveSearchers';
import { PendingMove } from '../../../mission/PendingMove';

/** The moves of the selected area's searchers (decision 140): the way to ask for them, and each one's waiting line. */
export function useMovePlan({
  polygon,
  polygons,
  assigned,
  canEdit,
}: {
  polygon: MissionPolygon;
  polygons: readonly MissionPolygon[];
  assigned: Participant[];
  canEdit: boolean;
}) {
  const moves = useMoves(polygon.missionId);
  const cancel = useCancelMove(polygon.missionId);
  return {
    action: (
      <>
        {(moves.isError || cancel.isError) && (
          <span role="alert">{cancel.isError ? 'ביטול ההעברה נכשל. נסו שוב.' : 'לא ניתן לטעון העברות ממתינות.'}</span>
        )}
        {canEdit && assigned.length > 0 && <MoveSearchers polygon={polygon} polygons={polygons} assigned={assigned} />}
      </>
    ),
    note: (participant: Participant) => {
      const order = [...(moves.data?.moves ?? [])].reverse().find((move) => move.participantId === participant.id);
      return (
        order && (
          <PendingMove
            order={order}
            polygons={polygons}
            busy={cancel.isPending}
            onCancel={canEdit ? cancel.mutate : undefined}
          />
        )
      );
    },
  };
}
