import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '..';
import { refreshCoverage } from '../../modules/polygons/polygons.coverage';
import { polygonCoverage, polygons } from '../schema';

/**
 * Counts again the hex cells of every polygon whose cells are out of date (`cells_counted` false), from its stored
 * route, right after the migrations: a polygon of an ended mission gets no new points that would trigger it. Each
 * polygon in its own transaction; a second run finds nothing to do.
 */
export async function recountCells(db: Db): Promise<number> {
  // A deleted polygon is not counted: its row would be picked up again on every run.
  const stale = await db
    .select({ polygonId: polygonCoverage.polygonId })
    .from(polygonCoverage)
    .innerJoin(polygons, eq(polygons.id, polygonCoverage.polygonId))
    .where(and(eq(polygonCoverage.cellsCounted, false), isNull(polygons.deletedAt)));
  for (const { polygonId } of stale) await db.transaction((tx) => refreshCoverage(tx, polygonId));
  return stale.length;
}
