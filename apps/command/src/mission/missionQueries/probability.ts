import { GroundType, ProbabilityBasisResponse, ProbabilityResponse } from '@trace/schemas';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../../api';
import { missionKeys } from './keys';

const PENDING_POLL_MS = 10_000;

/** The latest probability map of the mission; `probability.updated` reads it again when a new version is ready. */
export function useProbability(missionId: string | undefined) {
  return useQuery({
    queryKey: missionKeys.probability(missionId ?? ''),
    queryFn: ({ signal }) => apiRequest(`/missions/${missionId}/probability`, { schema: ProbabilityResponse, signal }),
    enabled: !!missionId,
    // A calculation that fails is not announced, and an announcement can be missed: ask until it is settled.
    refetchInterval: (query) =>
      query.state.data?.status === 'pending' && query.state.data.map ? PENDING_POLL_MS : false,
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

/**
 * The ground type worked out from the last known point. It sits under the probability key, so a new map (a moved last
 * known point, loaded terrain) reads it again.
 */
export function useGroundType(missionId: string | undefined) {
  return useQuery({
    queryKey: [...missionKeys.probability(missionId ?? ''), 'ground-type'],
    queryFn: ({ signal }) => apiRequest(`/missions/${missionId}/ground-type`, { schema: GroundType, signal }),
    enabled: !!missionId,
  });
}
