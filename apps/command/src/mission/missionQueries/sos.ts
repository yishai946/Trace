import { Sos, SosList } from '@trace/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest, ApiRequestError } from '../../api';
import { replaceById } from '@trace/mission-cache';
import { missionKeys } from './keys';

const SOS_RETRY_MS = 10_000;
/** How often the console asks which missions have an active SOS: a fallback for the live channel (`useActiveSosLive`). */
const ACTIVE_SOS_POLL_MS = 60_000;

/** The mission's SOS, newest first (UC-C14). Realtime keeps the cached list current. */
export function useSosList(missionId: string | undefined) {
  return useQuery({
    queryKey: missionKeys.sos(missionId ?? ''),
    queryFn: ({ signal }) => apiRequest(`/missions/${missionId}/sos`, { schema: SosList, signal }),
    enabled: !!missionId,
    // The interval below asks again, so a failure shows at once instead of after the default retries.
    retry: false,
    // Whether an SOS is active must not stay unknown: after a failure keep asking until it is known.
    refetchInterval: (query) => (query.state.status === 'error' ? SOS_RETRY_MS : false),
  });
}

/**
 * Whether the failed load calls for the "SOS state unknown" alert. With no answer from the server at all there is
 * nothing to say beyond the "לא Live" indicator; an error the server answered with is alerted (decision 24).
 */
export function alertsUnknownSos({ isError, error }: { isError: boolean; error: Error | null }): boolean {
  return isError && !(error instanceof ApiRequestError && error.code === 'NETWORK_ERROR');
}

/** UC-C14: the commander closes an SOS. The cached list takes the closed SOS at once. */
export function useCloseSos(missionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ sosId }: { missionId: string; sosId: string }) =>
      apiRequest(`/missions/${missionId}/sos/${sosId}/close`, { method: 'POST', schema: Sos }),
    onSuccess: (sos) => queryClient.setQueryData<Sos[]>(missionKeys.sos(missionId), replaceById(sos)),
  });
}

/**
 * The active SOS of every mission of the commander, newest first, so one in a mission that is not open still blocks the
 * screen (UC-C14). Kept live by `useActiveSosLive`; asked again every minute and when the window gets focus, in case it was down.
 */
export function useActiveSos() {
  return useQuery({
    queryKey: missionKeys.activeSos,
    queryFn: ({ signal }) => apiRequest('/sos/active', { schema: SosList, signal }),
    refetchInterval: ACTIVE_SOS_POLL_MS,
    refetchOnWindowFocus: true,
  });
}
