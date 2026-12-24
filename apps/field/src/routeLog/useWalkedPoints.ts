import type { LngLat } from '@trace/geo';
import { useQuery } from '@tanstack/react-query';
import { useSession } from '../state/session';
import { walkedPoints } from '.';

const none: LngLat[] = [];

/** How often the map reads the walked route again: progress along a stripe shows within this time. */
export const WALKED_REFRESH_MS = 30_000;

/**
 * Where the searcher walked while searching (#606), read from the phone's route log every half minute rather than on
 * every batch of fixes, so the map does not redo the work every few seconds.
 */
export function useWalkedPoints(): LngLat[] {
  const missionId = useSession((s) => s.missionId);
  const searching = useSession((s) => s.participation?.taskStatus === 'searching');
  const query = useQuery({
    queryKey: ['route-log', missionId],
    queryFn: () => (missionId ? walkedPoints(missionId) : none),
    enabled: !!missionId,
    // Only a search adds to the log: while paused the last read stands.
    refetchInterval: searching ? WALKED_REFRESH_MS : false,
    gcTime: 0,
  });
  return query.data ?? none;
}
