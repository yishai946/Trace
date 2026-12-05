import { cutToPolygon } from '@trace/geo';
import { CoverageArea, PolygonGeometry } from '@trace/schemas';
import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { polygonCoverage, polygons } from '../../db/schema';
import { StoredArea } from './polygons.coverageState';

/**
 * The ground searched so far in each of the mission's polygons, cut to the polygon (UC-S02). It is read from the
 * ground the Coverage recalculation keeps, so the map draws it without counting any GPS point itself. A polygon
 * nobody has searched yet, or whose stored ground cannot be read, is left out.
 */
export async function listCoverageAreas(db: Db, missionId: string): Promise<CoverageArea[]> {
  const rows = await db
    .select({ id: polygons.id, geometry: asGeoJson(polygons.geometry), area: polygonCoverage.area })
    .from(polygons)
    .innerJoin(polygonCoverage, eq(polygonCoverage.polygonId, polygons.id))
    .where(and(eq(polygons.missionId, missionId), isNull(polygons.deletedAt)));
  const areas: CoverageArea[] = [];
  for (const row of rows) {
    const stored = StoredArea.nullable().safeParse(row.area);
    if (!stored.success || !stored.data) continue;
    const inside = cutToPolygon(PolygonGeometry.parse(JSON.parse(row.geometry)), stored.data);
    const parsed = CoverageArea.safeParse({ polygonId: row.id, geometry: inside });
    if (parsed.success) areas.push(parsed.data);
  }
  return areas;
}
