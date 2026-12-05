import { useMutation, useQuery } from '@tanstack/react-query';
import { SeenIds, type MarkSeenBody } from '@trace/schemas';
import { ApiRequestError, apiRequest } from '../../api';
import { missionKeys } from './keys';

/** The reports and sightings the commander saw in the mission, kept on the server (UC-C14). */
export function useSeenQuery(missionId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: missionKeys.seen(missionId ?? ''),
    queryFn: ({ signal }) => apiRequest(`/missions/${missionId}/seen`, { schema: SeenIds, signal }),
    enabled: enabled && !!missionId,
    retry: false,
  });
}

/** The SOS the commander acknowledged, in all their missions. */
export function useSosAcksQuery(enabled: boolean) {
  return useQuery({
    queryKey: missionKeys.sosAcks,
    queryFn: ({ signal }) => apiRequest('/me/sos-acks', { schema: SeenIds, signal }),
    enabled,
    retry: false,
  });
}

/** Stores ids as seen or acknowledged; asked again a few times, as the commander does not see it fail. */
export function useMarkSeen() {
  return useMutation({
    mutationFn: ({ missionId, ...body }: MarkSeenBody & { missionId: string }) =>
      apiRequest(`/missions/${missionId}/seen`, { method: 'POST', body }),
    // A refusal (4xx) will not change by asking again; a failure to reach the server may.
    retry: (count, error) => count < 3 && !(error instanceof ApiRequestError && error.status < 500),
  });
}
