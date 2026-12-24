import type { TaskStatus } from '../participation';

/**
 * How long a searcher without a live connection still counts as online after their last update (a GPS point or a
 * battery report). Decision 44 leaves the threshold TBD in the spec; the owner set 2 minutes for the POC (#157).
 */
export const OFFLINE_AFTER_MS = 2 * 60 * 1000;

interface Reach {
  connected: boolean;
  lastUpdateAt: Date | null;
  now: Date;
}

/**
 * Whether nothing is heard from the phone: it holds no live connection to the mission and its last update is older than
 * {@link OFFLINE_AFTER_MS}. A phone in the iOS background may drop the connection while its GPS points keep arriving,
 * so the update time keeps it in reach.
 */
export function isOutOfReach({ connected, lastUpdateAt, now }: Reach): boolean {
  if (connected) return false;
  if (!lastUpdateAt) return true;
  return now.getTime() - lastUpdateAt.getTime() > OFFLINE_AFTER_MS;
}

/**
 * Whether a searcher is Offline for the commander (UC-C10, decisions 13, 86): out of reach in the middle of a search.
 * Outside a search the phone sends nothing by design (#566), so its silence means nothing and they can still be moved
 * (#791).
 */
export function isSearcherOffline({ taskStatus, ...reach }: Reach & { taskStatus: TaskStatus | null }): boolean {
  return taskStatus === 'searching' && isOutOfReach(reach);
}

/** The newest of the times a phone last reported something, or null when it never did. */
export function latestUpdateAt(times: readonly (Date | null)[]): Date | null {
  let latest: Date | null = null;
  for (const time of times) {
    if (time && (!latest || time.getTime() > latest.getTime())) latest = time;
  }
  return latest;
}
