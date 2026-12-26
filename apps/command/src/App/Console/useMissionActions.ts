import { canChangeLkp, canChangeReport, canSendMessage, isMissionEnded } from '@trace/domain';
import type { LkpDecision, Message, Mission, SendMessageBody, UpdateReportBody } from '@trace/schemas';
import { useRef, useState } from 'react';
import {
  assignErrorMessage,
  endErrorMessage,
  messageErrorMessage,
  reportErrorMessage,
  sightingErrorMessage,
  sosErrorMessage,
} from '../../mission/errorMessage';
import {
  useAssign,
  useCloseSos,
  useEndParticipation,
  useReportMutations,
  useSendMessage,
  useSightingMutations,
} from '../../mission/missionQueries';

// The mutations here live with the console, not with a page: a failure stays on screen when the commander leaves the
// page and comes back. A handler is undefined when the action is not allowed now (offline, or an ended mission), and
// the page hides it.

/** What the Reports screens (desktop and phone) may do (UC-C11). */
export function useReportActions(mission: Mission | undefined, operational: boolean) {
  const { handle, update, remove } = useReportMutations(mission?.id ?? '');
  const mutations = [handle, update, remove];
  // A mutation's own `isPending` lags a render behind a click: one change at a time runs, a second press is dropped.
  const inFlight = useRef(false);
  const run = (start: (options: { onSettled: () => void }) => void) => {
    if (inFlight.current) return;
    inFlight.current = true;
    start({ onSettled: () => (inFlight.current = false) });
  };
  const changeable = !!mission && operational && canChangeReport(mission.status);
  const failed = mutations.find((m) => m.isError);

  return {
    onHandle: changeable
      ? (id: string) => {
          update.reset();
          remove.reset();
          run((options) => handle.mutate(id, options));
        }
      : undefined,
    onUpdate: changeable
      ? (id: string, body: UpdateReportBody) => {
          handle.reset();
          remove.reset();
          run((options) => update.mutate({ reportId: id, ...body }, options));
        }
      : undefined,
    onDelete: changeable
      ? (id: string) => {
          handle.reset();
          update.reset();
          run((options) => remove.mutate(id, options));
        }
      : undefined,
    busy: mutations.some((m) => m.isPending),
    error: failed ? reportErrorMessage(failed.error) : null,
    ended: !!mission && isMissionEnded(mission.status),
  };
}

/** Assigning a searcher to a polygon (UC-C09) and ending their participation (UC-C18), for the Searchers page. */
export function useSearcherActions(mission: Mission | undefined, operational: boolean) {
  const assign = useAssign(mission?.id ?? '');
  const end = useEndParticipation(mission?.id ?? '');
  // A mutation outlives a switch of mission: only this mission's failure shows.
  const failedHere = (mutation: typeof assign | typeof end) =>
    mutation.isError && mutation.variables?.missionId === mission?.id;

  return {
    onAssign:
      mission && operational && !isMissionEnded(mission.status)
        ? (participantId: string, polygonId: string) => {
            end.reset();
            assign.mutate({ missionId: mission.id, participantId, polygonId });
          }
        : undefined,
    // Ending a searcher's activity is also what lets the mission end: it is refused while anyone is in the field (#391).
    onEnd:
      mission && operational
        ? (participantId: string) => {
            assign.reset();
            end.mutate({ missionId: mission.id, participantId });
          }
        : undefined,
    assigning: assign.isPending || end.isPending,
    assignError: failedHere(assign)
      ? assignErrorMessage(assign.error)
      : failedHere(end)
        ? endErrorMessage(end.error)
        : null,
  };
}

/** Sending a message (UC-C12), for the Messages page. */
export function useMessageSending(mission: Mission | undefined, operational: boolean) {
  const send = useSendMessage(mission?.id ?? '');
  return {
    ended: !!mission && isMissionEnded(mission.status),
    onSend:
      mission && operational && canSendMessage(mission.status)
        ? (body: SendMessageBody, onSent: (message: Message) => void) =>
            send.mutate({ missionId: mission.id, body }, { onSuccess: onSent })
        : undefined,
    sending: send.isPending,
    // A mutation outlives a switch of mission: only this mission's failure shows.
    sendError: send.isError && send.variables?.missionId === mission?.id ? messageErrorMessage(send.error) : null,
  };
}

/**
 * Closing an SOS (UC-C14). Safety continues until the searcher finishes the activity, so it stays possible in an ended
 * mission; only a missing connection blocks it.
 */
export function useSosActions(mission: Mission | undefined, operational: boolean) {
  const close = useCloseSos(mission?.id ?? '');
  // A mutation outlives a switch of mission: only this mission's state shows.
  const here = close.variables?.missionId === mission?.id;
  return {
    onClose: mission && operational ? (sosId: string) => close.mutate({ missionId: mission.id, sosId }) : undefined,
    closingId: close.isPending && here ? (close.variables?.sosId ?? null) : null,
    error: close.isError && here ? sosErrorMessage(close.error) : null,
  };
}

/** Making a sighting the last-seen point, or rejecting it (UC-C04), for the Sightings page. */
export function useSightingActions(mission: Mission | undefined, operational: boolean) {
  const { decide, includeInHeatmap, isPending } = useSightingMutations(mission?.id ?? '');
  // The hook outlives a switch of mission: a failure belongs to the mission it happened in.
  const [failure, setFailure] = useState<{ missionId: string; message: string } | null>(null);
  const writable = !!mission && canChangeLkp(mission.status);
  return {
    ended: !!mission && isMissionEnded(mission.status),
    /** Adding a sighting needs the map, so the page only asks for it: `nav.openAddSighting` does the rest. */
    canAdd: writable && operational,
    onDecide:
      writable && operational
        ? (sightingId: string, decision: LkpDecision) => {
            setFailure(null);
            decide(
              { sightingId, decision },
              { onError: (e) => setFailure({ missionId: mission.id, message: sightingErrorMessage(e) }) },
            );
          }
        : undefined,
    onIncludeInHeatmap:
      writable && operational
        ? (sightingId: string, included: boolean) => {
            setFailure(null);
            includeInHeatmap(
              { sightingId, included },
              { onError: (e) => setFailure({ missionId: mission.id, message: sightingErrorMessage(e) }) },
            );
          }
        : undefined,
    busy: isPending,
    error: failure && failure.missionId === mission?.id ? failure.message : null,
  };
}

export type ReportActions = ReturnType<typeof useReportActions>;
export type SightingActions = ReturnType<typeof useSightingActions>;
export type SearcherActions = ReturnType<typeof useSearcherActions>;
export type SosActions = ReturnType<typeof useSosActions>;
export type MessageSending = ReturnType<typeof useMessageSending>;
