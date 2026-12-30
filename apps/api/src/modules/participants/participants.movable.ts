import { isSearcherOffline, latestUpdateAt, type TaskStatus } from '@trace/domain';
import type { SearcherOfflineDetails } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import type { Tx } from '../../db';
import { searchers } from '../../db/schema';
import { AppError } from '../../errors';

/** Refuses to move or unassign a searcher who is offline: they would not learn of it (UC-C09, decision 86). */
export async function assertMovable(
  tx: Tx,
  participation: {
    id: string;
    searcherId: string;
    callsign: number;
    taskStatus: TaskStatus | null;
    positionAt: Date | null;
    batteryMeasuredAt: Date | null;
  },
  connected: ReadonlySet<string>,
): Promise<void> {
  const lastUpdateAt = latestUpdateAt([participation.positionAt, participation.batteryMeasuredAt]);
  const online = !isSearcherOffline({
    connected: connected.has(participation.searcherId),
    lastUpdateAt,
    now: new Date(),
    taskStatus: participation.taskStatus,
  });
  if (online) return;
  const [searcher] = await tx
    .select({ name: searchers.name })
    .from(searchers)
    .where(eq(searchers.id, participation.searcherId));
  const details: SearcherOfflineDetails = {
    searchers: [{ participantId: participation.id, callsign: participation.callsign, name: searcher?.name ?? '' }],
  };
  throw new AppError(
    409,
    'SEARCHER_OFFLINE',
    'An offline searcher cannot be moved or taken off their polygon',
    details,
  );
}
