import { Sos, type CreateSosBody, type SosTrackPoint } from '@trace/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { upsertSos } from '@trace/mission-cache';
import { getNetworkStateAsync } from 'expo-network';
import { apiBaseUrl, apiRequest, ApiRequestError } from '../../api';
import { missionKeys } from '../../mission/queries';
import { routeForSos } from '../../routeLog';
import { sosSendFailure } from '../sendFailure';
import { useUndeliveredFailure } from '../useUndeliveredFailure';
import { useUndeliveredSos } from '../useUndeliveredSos';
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
 * so a second send is safe; either way the answer goes into the cached list. The send is noted in `useUndeliveredSos`
 * until it is answered, so a failure is still known on other screens and after a restart.
 */
export function useActivateSos() {
  const token = useSession((s) => s.token);
  const missionId = useSession((s) => s.missionId);
  const queryClient = useQueryClient();
  return useMutation({
    // Not paused while the client thinks it is offline: the check below must run, so the searcher is told at once.
    networkMode: 'always',
    onMutate: () => {
      const key = useSession.getState().participation?.id;
      const list = queryClient.getQueryData<Sos[]>(missionKeys.sos(missionId ?? ''));
      if (key)
        useUndeliveredSos.getState().start(
          key,
          list?.map((sos) => sos.id),
        );
      return { key };
    },
    onError: (error, _body, context) => {
      const failure = sosSendFailure(error);
      if (context?.key && failure) useUndeliveredSos.getState().fail(context.key, failure);
    },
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
    onSuccess: (sos, _body, context) => {
      if (context.key) useUndeliveredSos.getState().delivered(context.key);
      if (!missionId) return;
      queryClient.setQueryData<Sos[]>(missionKeys.sos(missionId), (list) => upsertSos(sos)(list ?? []));
    },
  });
}

/**
 * The SOS send as the screen shows it: `failure` is why it was not delivered, until it is delivered (#1178) or the
 * searcher says they do not need help. While a retry is on its way the card steps aside, and comes back (and vibrates) if
 * that one fails too.
 */
export function useSosSend() {
  const { mutate, isPending, error } = useActivateSos();
  const participantId = useSession((s) => s.participation?.id);
  const noted = useUndeliveredFailure();
  // With no participation yet there is nothing to note it under; the screen still says this send failed.
  const failure = participantId ? noted : sosSendFailure(error);
  const dismissFailure = useUndeliveredSos((s) => s.dismiss);
  return { sending: isPending, failure: isPending ? null : failure, send: mutate, dismissFailure };
}
