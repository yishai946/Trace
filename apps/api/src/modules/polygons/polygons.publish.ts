import type { ServiceDeps } from '../serviceDeps';
import { listPolygons } from './polygons.service';

/**
 * Sends the named polygons as they are now to the whole mission. A change of who searches a polygon needs this: the
 * other searchers hear of no one else's `participant.updated` (decision 32), only of the polygon's count (#830).
 * Nulls and deleted polygons are skipped.
 */
export async function publishPolygons(
  { db, realtime }: Pick<ServiceDeps, 'db' | 'realtime'>,
  missionId: string,
  polygonIds: readonly (string | null)[],
): Promise<void> {
  const ids = new Set(polygonIds.filter((id) => id !== null));
  if (ids.size === 0) return;
  for (const polygon of await listPolygons(db, missionId)) {
    if (ids.has(polygon.id)) realtime.publish({ type: 'polygon.saved', missionId, polygon });
  }
}
