import { usePolygonTerrain, useProbability, useRequestMoves, useSosList } from '../missionQueries';
import { moveErrorMessage } from '../moveView';
import { SmartAssignmentDialog, type SmartAssignmentDialogProps } from '.';

/**
 * The proposal with its approval: every line in one request, all or none. A searcher without an area is assigned at
 * once; one who has an area is asked to confirm the move (decision 140). The window stays open on a refusal.
 */
export function SmartAssignmentApproval({
  missionId,
  ...dialog
}: { missionId: string } & Omit<SmartAssignmentDialogProps, 'onApprove' | 'saving' | 'error' | 'sos' | 'terrain'>) {
  const request = useRequestMoves(missionId);
  const sos = useSosList(missionId).data;
  const mapVersion = useProbability(missionId).data?.map?.version;
  const terrain = usePolygonTerrain(missionId, dialog.polygons, true, mapVersion).data;
  return (
    <SmartAssignmentDialog
      {...dialog}
      sos={sos}
      terrain={terrain}
      saving={request.isPending}
      error={request.isError ? moveErrorMessage(request.error) : null}
      onApprove={(moves) => request.mutate(moves, { onSuccess: dialog.onClose })}
    />
  );
}
