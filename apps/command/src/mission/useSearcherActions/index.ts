import { isMissionEnded } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import { assignErrorMessage, endErrorMessage, unassignErrorMessage } from '../errorMessage';
import { useAssign, useEndParticipation, useUnassign } from '../missionQueries';

/**
 * What the commander does to a searcher: assigning (UC-C09), taking them off their polygon (decision 136) and ending
 * their participation (UC-C18). A handler is undefined when the action is not allowed now (offline, or an ended
 * mission).
 */
export function useSearcherActions(mission: Mission | undefined, operational: boolean) {
  const assign = useAssign(mission?.id ?? '');
  const unassign = useUnassign(mission?.id ?? '');
  const end = useEndParticipation(mission?.id ?? '');
  const mutations = [assign, unassign, end];
  const assignable = !!mission && operational && !isMissionEnded(mission.status);
  // One failure at a time: a new action clears what the last one said.
  const reset = () => mutations.forEach((mutation) => mutation.reset());
  // A mutation outlives a switch of mission: only this mission's failure shows.
  const failedHere = (mutation: (typeof mutations)[number]) =>
    mutation.isError && mutation.variables?.missionId === mission?.id;

  const failure = () => {
    if (failedHere(assign)) return assignErrorMessage(assign.error);
    if (failedHere(unassign)) return unassignErrorMessage(unassign.error);
    return failedHere(end) ? endErrorMessage(end.error) : null;
  };

  return {
    /** Forgets the last failure, when another action takes its place. */
    reset,
    onAssign: assignable
      ? (participantId: string, polygonId: string) => {
          reset();
          assign.mutate({ missionId: mission.id, participantId, polygonId });
        }
      : undefined,
    onUnassign: assignable
      ? (participantId: string) => {
          reset();
          unassign.mutate({ missionId: mission.id, participantId });
        }
      : undefined,
    // Ending a searcher's activity is also what lets the mission end: it is refused while anyone is in the field (#391).
    onEnd:
      mission && operational
        ? (participantId: string) => {
            reset();
            end.mutate({ missionId: mission.id, participantId });
          }
        : undefined,
    assigning: mutations.some((mutation) => mutation.isPending),
    assignError: failure(),
  };
}

export type SearcherActions = ReturnType<typeof useSearcherActions>;
