import { Sos, type CreateSosBody, type SosTrackPoint } from '@trace/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { upsertSos } from '@trace/mission-cache';
import { getNetworkStateAsync } from 'expo-network';
import { useEffect, useState } from 'react';
import { apiBaseUrl, apiRequest, ApiRequestError } from '../../api';
import { missionKeys } from '../../mission/queries';
import { routeForSos } from '../../routeLog';
import { sosSendFailure } from '../sendFailure';
import { ownActiveSos, reachedServer } from '../sosList';
import { useSession } from '../../state/session';

/** How long the SOS waits for the kept route to be read. */
const ROUTE_READ_LIMIT_MS = 1000;

function withinTime(read: Promise<SosTrackPoint[]>, ms: number): Promise<SosTrackPoint[]> {
  const late = new Promise<SosTrackPoint[]>((resolve) => setTimeout(() => resolve([]), ms));
  return Promise.race([read.catch(() => []), late]);
}

/**
 * Sends an SOS (UC-F13). It needs the server. With no connection it fails at once with `NETWORK_ERROR` instead of
 * waiting for a request that cannot work, and nothing is queued: UC-F13's Offline flow says the SOS was not delivered and
 * offers to dial instead (#84). An SOS sent late, after the connection is back, could mislead the commander. The API answers 200 with the active SOS when the searcher already has one,
 * so a second send is safe; either way the answer goes into the cached list. `context` keeps the list as it was when the
 * send started, to tell later whether an SOS whose answer was lost did arrive.
 */
export function useActivateSos() {
  const token = useSession((s) => s.token);
  const missionId = useSession((s) => s.missionId);
  const queryClient = useQueryClient();
  return useMutation({
    // Not paused while the client thinks it is offline: the check below must run, so the searcher is told at once.
    networkMode: 'always',
    onMutate: () => ({ before: queryClient.getQueryData<Sos[]>(missionKeys.sos(missionId ?? '')) }),
    mutationFn: async (body: CreateSosBody) => {
      const network = await getNetworkStateAsync();
      if (!network.isConnected || network.isInternetReachable === false) {
        throw new ApiRequestError(0, 'NETWORK_ERROR', 'No connection');
      }
      // The route kept on this phone goes with the call (decision 103); without it, or when it is slow, the SOS goes alone.
      const track = missionId ? await withinTime(routeForSos(missionId), ROUTE_READ_LIMIT_MS) : [];
      return apiRequest(`/missions/${missionId}/sos`, {
        baseUrl: apiBaseUrl,
        token,
        method: 'POST',
        body: { ...body, track },
        schema: Sos,
      });
    },
    onSuccess: (sos) => {
      if (!missionId) return;
      queryClient.setQueryData<Sos[]>(missionKeys.sos(missionId), (list) => upsertSos(sos)(list ?? []));
    },
  });
}

/**
 * The SOS send as the screen shows it: `failure` is why it was not delivered, and is dropped once its SOS shows up in the
 * list (#1178). After a retry, a closed SOS may be the one of the earlier try, so it does not drop the retry's failure.
 */
export function useSosSend(list: Sos[] | undefined, participantId: string | undefined) {
  const { mutate, reset, isPending, isError, error, context } = useActivateSos();
  const [retried, setRetried] = useState(false);
  const own = list ?? [];
  const arrived = isError && reachedServer(own, participantId, retried ? undefined : context?.before);
  const failure = arrived ? null : sosSendFailure(error);
  const active = ownActiveSos(own, participantId) !== null;
  // Forget the error while the SOS is active, so it does not come back once that SOS is closed.
  useEffect(() => {
    if (active && isError) reset();
  }, [active, isError, reset]);
  const send = (body: CreateSosBody) => {
    setRetried(failure !== null);
    mutate(body);
  };
  return { sending: isPending, failure, send };
}
