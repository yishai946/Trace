import type { QueryClient } from '@tanstack/react-query';
import { missionKeys } from '../mission/missionQueries';

/** Searched ground is refetched at most this often per mission: a stream of GPS batches must not refetch it each time. */
export const COVERAGE_REFRESH_MS = 5000;

const pending = new Map<string, ReturnType<typeof setTimeout>>();

/**
 * Fetches the mission's searched ground again soon. The server counts it after a batch of GPS points, so it changes
 * without an event of its own; calls within the delay share one fetch.
 */
export function refreshCoverageAreas(queryClient: QueryClient, missionId: string): void {
  if (pending.has(missionId)) return;
  pending.set(
    missionId,
    setTimeout(() => {
      pending.delete(missionId);
      void queryClient.invalidateQueries({ queryKey: missionKeys.coverageAreas(missionId) });
    }, COVERAGE_REFRESH_MS),
  );
}
