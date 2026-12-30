import { cellsInside, hexCenter, type LngLat, type LngLatPolygon } from '@trace/geo';
import { eq } from 'drizzle-orm';
import type { Db } from '../../db';
import { probabilityCells } from '../../db/schema';
import { latestMap } from '../probability/probability.read';

/**
 * How much of the probability map a boundary holds as it is drawn, kept with the area so a later map can be compared
 * with it. Null while the mission has no map.
 */
export async function poaReader(db: Db, missionId: string): Promise<(polygon: LngLatPolygon) => number | null> {
  const map = await latestMap(db, missionId, 'ready');
  if (!map) return () => null;
  const rows = await db
    .select({ q: probabilityCells.q, r: probabilityCells.r, p: probabilityCells.pInitial })
    .from(probabilityCells)
    .where(eq(probabilityCells.mapId, map.id));
  const origin: LngLat = [map.originLng, map.originLat];
  const cells = rows.map((row) => ({ point: hexCenter(origin, row, map.cellSizeMeters), p: row.p }));
  return (polygon) => cellsInside(polygon, cells).reduce((sum, cell) => sum + cell.p, 0);
}
