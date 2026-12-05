import { cutToPolygon } from '@trace/geo';
import { CoverageArea, PolygonGeometry } from '@trace/schemas';
import { and, eq, exists, isNull } from 'drizzle-orm';
import { asGeoJson } from '../../db/geometry';
import { assignments, polygonCoverage, polygons } from '../../db/schema';
import type { ServiceDeps } from '../serviceDeps';
import { requestCoverage } from './polygons.coverage';
import { StoredArea } from './polygons.coverageState';

/**
 * The ground searched so far in each of the mission's polygons, cut to the polygon (UC-S02). It is read from the
 * ground the Coverage recalculation keeps, so the map draws it without counting any GPS point itself. A polygon
 * nobody has searched yet, or whose stored ground cannot be read, is left out.
 */
export async function listCoverageAreas(deps: ServiceDeps, missionId: string): Promise<CoverageArea[]> {
  const { db } = deps;
  await countMissingGround(deps, missionId);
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

/**
 * A polygon that was searched before the ground was kept has none stored yet: its recalculation is requested (once,
 * the stored state is saved even when nothing counts), and the map gets the ground when it is done.
 */
async function countMissingGround({ db, ...rest }: ServiceDeps, missionId: string): Promise<void> {
  const missing = await db
    .select({ id: polygons.id })
    .from(polygons)
    .leftJoin(polygonCoverage, eq(polygonCoverage.polygonId, polygons.id))
    .where(
      and(
        eq(polygons.missionId, missionId),
        isNull(polygons.deletedAt),
        isNull(polygonCoverage.polygonId),
        exists(db.select({ id: assignments.id }).from(assignments).where(eq(assignments.polygonId, polygons.id))),
      ),
    );
  await requestCoverage(
    { db, ...rest },
    missing.map((row) => row.id),
  );
}
