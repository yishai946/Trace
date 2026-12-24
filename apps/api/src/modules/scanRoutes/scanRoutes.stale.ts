import { and, eq, inArray } from 'drizzle-orm';
import type { Tx } from '../../db';
import { participations, scanRoutes } from '../../db/schema';
import type { ServiceDeps } from '../serviceDeps';

/** A searcher whose route has just gone stale, to be told once the change is saved (#688). */
export interface StaleRoute {
  searcherId: string;
  polygonId: string;
}

/**
 * The routes of these polygons no longer fit: a boundary or an assignment changed (#605). Returns the searchers whose
 * routes went stale now; routes already stale are left out.
 */
export async function markScanRoutesStale(tx: Tx, polygonIds: readonly (string | null)[]): Promise<StaleRoute[]> {
  const ids = polygonIds.filter((id): id is string => id !== null);
  if (ids.length === 0) return [];
  const marked = await tx
    .update(scanRoutes)
    .set({ stale: true })
    .where(and(inArray(scanRoutes.polygonId, ids), eq(scanRoutes.stale, false)))
    .returning({ participationId: scanRoutes.participationId, polygonId: scanRoutes.polygonId });
  if (marked.length === 0) return [];
  const searchers = await tx
    .select({ id: participations.id, searcherId: participations.searcherId })
    .from(participations)
    .where(
      inArray(
        participations.id,
        marked.map((m) => m.participationId),
      ),
    );
  return marked.flatMap((m) => {
    const searcherId = searchers.find((s) => s.id === m.participationId)?.searcherId;
    return searcherId ? [{ searcherId, polygonId: m.polygonId }] : [];
  });
}

/** Tells each searcher whose route went stale, except the one whose own change caused it (#688). */
export function publishStaleRoutes(
  realtime: ServiceDeps['realtime'],
  input: { missionId: string; staleRoutes: readonly StaleRoute[]; causedBy: string },
): void {
  for (const stale of input.staleRoutes) {
    if (stale.searcherId === input.causedBy) continue;
    realtime.publish({ type: 'scan-route.stale', missionId: input.missionId, ...stale });
  }
}
