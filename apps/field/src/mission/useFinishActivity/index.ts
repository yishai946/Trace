import { OwnParticipation } from '@trace/schemas';
import { useMutation } from '@tanstack/react-query';
import { useCallback, useRef } from 'react';
import { useAlerts } from '../../alerts';
import { ApiRequestError, apiBaseUrl, apiRequest } from '../../api';
import { useSession } from '../../state/session';
import { sendQueued } from '../../tracking';

/** A Hebrew message for a failed "סיימתי פעילות" (UC-F15). */
export function finishActivityError(error: unknown): string {
  if (error instanceof ApiRequestError && error.code === 'NETWORK_ERROR') {
    return 'אין חיבור לשרת. הפעילות לא הסתיימה, נסו שוב.';
  }
  return 'הפעולה לא הושלמה. נסו שוב.';
}

async function postFinishActivity() {
  // The mission is the one the searcher confirmed in, whatever happens to the session during the flush.
  const { token, missionId } = useSession.getState();
  // The live event that ends the participation may arrive before this answer: it is not the commander's doing.
  useSession.getState().setSelfFinishing(true);
  // What the phone collected goes first: the server refuses points once the activity ended. A second time for what
  // the GPS added while the first was on its way, which on a weak connection takes long. Not the battery report
  // that usually goes with them: the searcher is waiting, and it says nothing about an activity that ends.
  await sendQueued();
  await sendQueued();
  const participation = await apiRequest(`/missions/${missionId}/participation/finish-activity`, {
    baseUrl: apiBaseUrl,
    token,
    method: 'POST',
    schema: OwnParticipation,
  });
  return { missionId, participation };
}

/**
 * "סיימתי פעילות / יצאתי מהשטח" (UC-F15): the server ends the participation, and the session then stops the background
 * tracking and shows Fm13. Nothing changes on the phone until the server agrees. A second tap while the request is on
 * its way is dropped. The searcher ended it themselves, so the "removed by the commander" notice is cleared.
 */
export function useFinishActivity() {
  const mutation = useMutation({
    mutationFn: postFinishActivity,
    onSettled: (_data, error) => {
      // A request lost on the network may still have reached the server, whose end event then arrives late: it stays
      // the searcher's own. Any other failure means the server refused, so a later removal is the commander's.
      const lost = error instanceof ApiRequestError && error.code === 'NETWORK_ERROR';
      if (!lost) useSession.getState().setSelfFinishing(false);
    },
    // The answer belongs to the mission it was asked in: after a move to another mission it must not reach that session.
    onSuccess: ({ missionId, participation }) => {
      const session = useSession.getState();
      if (session.missionId !== missionId) return;
      session.updateParticipation(participation);
      session.dismissAssignmentNotice();
      // Out of the field: what was announced about the search no longer asks anything of them. An SOS still may.
      useAlerts.getState().keepSosOnly();
    },
  });
  const inFlight = useRef(false);
  const { mutate } = mutation;
  const finish = useCallback(() => {
    if (inFlight.current) return;
    inFlight.current = true;
    mutate(undefined, {
      onSettled: () => {
        inFlight.current = false;
      },
    });
  }, [mutate]);
  return { finish, pending: mutation.isPending, error: mutation.isError ? finishActivityError(mutation.error) : null };
}
