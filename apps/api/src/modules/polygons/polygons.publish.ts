import type { MissionPolygon } from '@trace/schemas';
import type { Db } from '../../db';
import type { ServiceDeps } from '../serviceDeps';
import { listPolygons } from './polygons.service';

/**
 * The named polygons as they are now. A change of who searches a polygon sends them to the whole mission: the other
 * searchers hear of no one else's `participant.updated` (decision 32), only of the polygon's count (#830).
 * Nulls and deleted polygons are skipped.
 */
export async function polygonsNamed(db: Db, missionId: string, polygonIds: readonly (string | null)[]) {
  const ids = new Set(polygonIds.filter((id) => id !== null));
  if (ids.size === 0) return [];
  return (await listPolygons(db, missionId)).filter((polygon) => ids.has(polygon.id));
}

/** Tells the mission of the polygons as they were read. */
export function announcePolygons(realtime: ServiceDeps['realtime'], missionId: string, polygons: MissionPolygon[]) {
  for (const polygon of polygons) realtime.publish({ type: 'polygon.saved', missionId, polygon });
}

/** Reads the named polygons and sends them to the whole mission. */
export async function publishPolygons(
  { db, realtime }: Pick<ServiceDeps, 'db' | 'realtime'>,
  missionId: string,
  polygonIds: readonly (string | null)[],
): Promise<void> {
  announcePolygons(realtime, missionId, await polygonsNamed(db, missionId, polygonIds));
}
