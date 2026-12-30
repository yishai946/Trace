import { MoveOrderList, RequestMovesResponse, type MoveLine } from '@trace/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../api';
import { missionKeys } from './keys';

/** The moves that wait for a searcher's confirmation, or failed (decision 140). Realtime reads them again. */
export function useMoves(missionId: string) {
  return useQuery({
    queryKey: missionKeys.moves(missionId),
    queryFn: ({ signal }) => apiRequest(`/missions/${missionId}/moves`, { schema: MoveOrderList, signal }),
  });
}

/** Asks searchers to move to other areas or back to the rally point, all or none. */
export function useRequestMoves(missionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (moves: MoveLine[]) =>
      apiRequest(`/missions/${missionId}/moves`, { method: 'POST', body: { moves }, schema: RequestMovesResponse }),
    // Also after a refusal: it means the searchers as cached are behind.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: missionKeys.moves(missionId) }),
        queryClient.invalidateQueries({ queryKey: missionKeys.participants(missionId) }),
      ]),
  });
}

/** Takes back a pending move, or clears a failed one. */
export function useCancelMove(missionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (moveId: string) => apiRequest(`/missions/${missionId}/moves/${moveId}`, { method: 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: missionKeys.moves(missionId) }),
  });
}
