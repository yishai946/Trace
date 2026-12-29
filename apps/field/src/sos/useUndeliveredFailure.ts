import { useEffect } from 'react';
import { useSession } from '../state/session';
import type { SosSendFailure } from './sendFailure';
import { reachedServer } from './sosList';
import { useMissionSos } from './useMissionSos';
import { useUndeliveredSos } from './useUndeliveredSos';

/**
 * Why this searcher's SOS was not delivered, or null. It is dropped once their SOS shows up from the server after all:
 * active, or one that was not there when the send started (#1178).
 */
export function useUndeliveredFailure(): SosSendFailure | null {
  const participantId = useSession((s) => s.participation?.id);
  const list = useMissionSos().data ?? [];
  const { key, failure, unanswered, before, delivered } = useUndeliveredSos();
  const mine = participantId !== undefined && key === participantId;
  const arrived = mine && unanswered && reachedServer(list, participantId, before);
  useEffect(() => {
    if (arrived) delivered(participantId);
  }, [arrived, delivered, participantId]);
  return mine && !arrived ? failure : null;
}
