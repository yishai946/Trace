import { ProbabilityBasisResponse, ProbabilityResponse } from '@trace/schemas';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../api';
import { missionKeys } from './keys';

/** The latest probability map of the mission; `probability.updated` reads it again when a new version is ready. */
export function useProbability(missionId: string | undefined) {
  return useQuery({
    queryKey: missionKeys.probability(missionId ?? ''),
    queryFn: ({ signal }) => apiRequest(`/missions/${missionId}/probability`, { schema: ProbabilityResponse, signal }),
    enabled: !!missionId,
  });
}

/** What the latest map was calculated from: the tooltip's number of cases and the "what is this based on" panel. */
export function useProbabilityBasis(missionId: string | undefined, version: number | undefined) {
  return useQuery({
    queryKey: [...missionKeys.probabilityBasis(missionId ?? ''), version],
    queryFn: ({ signal }) =>
      apiRequest(`/missions/${missionId}/probability/basis`, { schema: ProbabilityBasisResponse, signal }),
    enabled: !!missionId && version !== undefined,
  });
}
