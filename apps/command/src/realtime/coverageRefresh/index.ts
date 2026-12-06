import type { QueryClient } from '@tanstack/react-query';
import { missionKeys } from '../../mission/missionQueries';

/** At most one read of a mission's covered cells this often, however many polygons report new cells. */
export const COVERAGE_REFRESH_MS = 3000;

const last = new Map<string, number>();
const pending = new Set<string>();

/**
 * Reads the mission's covered cells again, at most once per `COVERAGE_REFRESH_MS`: with many searchers in many areas
 * every batch announces a polygon, and reading every cell of the mission for each one would swamp the console. The
 * first change is read at once, later ones together at the end of the interval.
 */
export function refreshCoverageCells(queryClient: QueryClient, missionId: string, now = Date.now()): void {
  if (pending.has(missionId)) return;
  const wait = (last.get(missionId) ?? 0) + COVERAGE_REFRESH_MS - now;
  const read = () => {
    pending.delete(missionId);
    last.set(missionId, Date.now());
    // A read still running started before these changes: it is cancelled and read again.
    void queryClient.invalidateQueries({ queryKey: missionKeys.coverageCells(missionId) });
  };
  if (wait <= 0) {
    read();
    return;
  }
  pending.add(missionId);
  setTimeout(read, wait);
}
