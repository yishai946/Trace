import { useRequestMoves } from '../missionQueries';
import { moveErrorMessage } from '../moveView';
import { SmartAssignmentDialog, type SmartAssignmentDialogProps } from '.';

/**
 * The proposal with its approval: every line in one request, all or none. A searcher without an area is assigned at
 * once; one who has an area is asked to confirm the move (decision 140). The window stays open on a refusal.
 */
export function SmartAssignmentApproval({
  missionId,
  ...dialog
}: { missionId: string } & Omit<SmartAssignmentDialogProps, 'onApprove' | 'saving' | 'error'>) {
  const request = useRequestMoves(missionId);
  return (
    <SmartAssignmentDialog
      {...dialog}
      saving={request.isPending}
      error={request.isError ? moveErrorMessage(request.error) : null}
      onApprove={(moves) => request.mutate(moves, { onSuccess: dialog.onClose })}
    />
  );
}
