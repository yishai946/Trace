import { hexOfPointAtSize } from '@trace/geo';
import type { ProbabilityLocated } from '@trace/schemas';
import { and, desc, eq } from 'drizzle-orm';
import type { Point } from 'geojson';
import type { Db, Tx } from '../../db';
import { probabilityCells, probabilityMaps } from '../../db/schema';

/**
 * Where a place stands on the mission's last map (#599): the share of the cell it is in, and the share of all the
 * cells that are at least as likely, which is the containment level the place falls in. Null when no map was made.
 * Used when the missing person is located, to compare the forecast with the find (#602).
 */
export async function locatedOn(db: Db | Tx, missionId: string, place: Point): Promise<ProbabilityLocated | null> {
  const [map] = await db
    .select({
      id: probabilityMaps.id,
      version: probabilityMaps.version,
      lng: probabilityMaps.originLng,
      lat: probabilityMaps.originLat,
      size: probabilityMaps.cellSizeMeters,
    })
    .from(probabilityMaps)
    .where(and(eq(probabilityMaps.missionId, missionId), eq(probabilityMaps.status, 'ready')))
    .orderBy(desc(probabilityMaps.version))
    .limit(1);
  if (!map || map.size <= 0) return null;
  const cells = await db
    .select({ q: probabilityCells.q, r: probabilityCells.r, p: probabilityCells.pCurrent })
    .from(probabilityCells)
    .where(eq(probabilityCells.mapId, map.id));
  const [lng = 0, lat = 0] = place.coordinates;
  const { q, r } = hexOfPointAtSize([map.lng, map.lat], [lng, lat], map.size);
  const here = cells.find((cell) => cell.q === q && cell.r === r);
  if (!here) return { version: map.version, insideMap: false, probability: null, containment: null };
  const atLeast = cells.filter((cell) => cell.p >= here.p).reduce((sum, cell) => sum + cell.p, 0);
  return { version: map.version, insideMap: true, probability: here.p, containment: Math.min(1, atLeast) };
}
