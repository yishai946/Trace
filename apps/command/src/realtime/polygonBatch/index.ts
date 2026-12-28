import type { QueryClient } from '@tanstack/react-query';
import { upsertById } from '@trace/mission-cache';
import type { MissionPolygon } from '@trace/schemas';
import { missionKeys } from '../../mission/missionQueries';

/** How long saved polygons are gathered, so the areas of one save appear together. */
export const POLYGON_BATCH_MS = 40;

const waiting = new Map<string, Map<string, MissionPolygon>>();

/**
 * Puts a saved polygon in the mission's list. The server announces each polygon of a group save on its own, so they
 * are gathered for a moment and written in one go: the areas of a save appear together, not one after another.
 */
export function upsertPolygonSoon(queryClient: QueryClient, missionId: string, polygon: MissionPolygon): void {
  const batch = waiting.get(missionId);
  if (batch) {
    batch.set(polygon.id, polygon);
    return;
  }
  waiting.set(missionId, new Map([[polygon.id, polygon]]));
  setTimeout(() => {
    const gathered = waiting.get(missionId);
    waiting.delete(missionId);
    if (!gathered) return;
    queryClient.setQueryData<MissionPolygon[]>(missionKeys.polygons(missionId), (list) =>
      [...gathered.values()].reduce<MissionPolygon[] | undefined>((current, one) => upsertById(one)(current), list),
    );
  }, POLYGON_BATCH_MS);
}
