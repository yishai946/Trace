import { and, asc, eq, gt, isNull, sql } from 'drizzle-orm';
import { PointGeometry } from '@trace/schemas';
import type { Db } from '..';
import { asGeoJson } from '../geometry';
import { polygons } from '../schema';
import { countBatch } from '../../modules/polygons/polygons.coverageCount';
import { refreshCoverage } from '../../modules/polygons/polygons.coverage';
import { legacyTrackPoints } from './table';

/** How many stored points are counted at a time, so a long route never sits in memory whole. */
const PAGE = 1000;

async function hasTable(db: Db, name: string): Promise<boolean> {
  const [row] = await db.execute<{ found: string | null }>(sql`select to_regclass(${`public.${name}`})::text as found`);
  return !!row?.found;
}

/** Counts one participation's stored route into hex cells, a page at a time, oldest first. */
async function convertParticipation(db: Db, participationId: string): Promise<void> {
  let after: Date | null = null;
  for (;;) {
    const rows = await db
      .select({
        position: asGeoJson(legacyTrackPoints.position),
        recordedAt: legacyTrackPoints.recordedAt,
        accuracy: legacyTrackPoints.accuracy,
        context: legacyTrackPoints.context,
      })
      .from(legacyTrackPoints)
      .where(
        and(
          eq(legacyTrackPoints.participationId, participationId),
          after ? gt(legacyTrackPoints.recordedAt, after) : undefined,
        ),
      )
      .orderBy(asc(legacyTrackPoints.recordedAt))
      .limit(PAGE);
    const last = rows.at(-1);
    if (!last) break;
    const points = rows.map((row) => ({
      position: PointGeometry.parse(JSON.parse(row.position)).coordinates,
      recordedAt: row.recordedAt.getTime(),
      accuracy: row.accuracy,
      context: row.context,
    }));
    await db.transaction((tx) => countBatch(tx, { participationId, points }));
    after = last.recordedAt;
    if (rows.length < PAGE) break;
  }
}

/**
 * Turns the GPS routes stored before decision 103 into hex cells, recalculates the Coverage of the polygons they
 * touched, and drops the routes: the server keeps no route from then on. Runs after the migrations, once: a database
 * without `track_points` has nothing to convert. Cells already counted are only widened, so a second run is harmless.
 */
export async function convertLegacyTracks(db: Db): Promise<number> {
  if (!(await hasTable(db, 'track_points'))) return 0;
  const owners = await db.selectDistinct({ id: legacyTrackPoints.participationId }).from(legacyTrackPoints);
  for (const { id } of owners) await convertParticipation(db, id);
  // Every polygon, not only those with new cells: an older one may still show a percent counted from the routes' area.
  const all = await db.select({ id: polygons.id }).from(polygons).where(isNull(polygons.deletedAt));
  for (const { id } of all) await db.transaction((tx) => refreshCoverage(tx, id));
  await db.execute(sql`drop table track_points`);
  return owners.length;
}
