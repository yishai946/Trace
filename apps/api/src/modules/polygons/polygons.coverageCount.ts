import type { CoveragePoint } from '@trace/geo';
import { PolygonGeometry } from '@trace/schemas';
import { and, eq, isNull } from 'drizzle-orm';
import type { Tx } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { assignments, participations, polygons } from '../../db/schema';
import { chooseOrigin, coveredCells, gridOf, saveCells } from './polygons.coverageCells';

type Window = Pick<typeof assignments.$inferSelect, 'assignedAt' | 'endedAt'>;

const inWindow = ({ assignedAt, endedAt }: Window, at: number) =>
  at >= assignedAt.getTime() && (!endedAt || at < endedAt.getTime());

/**
 * Counts the hex cells one polygon's stretch of a batch covered, and marks the polygon searched (Coverage 0 instead of
 * null) once a Searching point lands in it. Whether that changed what the polygon shows.
 */
async function countPolygon(
  tx: Tx,
  { polygonId, participationId, points }: { polygonId: string; participationId: string; points: CoveragePoint[] },
): Promise<boolean> {
  const [polygon] = await tx
    .select({
      geometry: asGeoJson(polygons.geometry),
      gridOrigin: asGeoJson(polygons.gridOrigin),
      coverage: polygons.coverage,
    })
    .from(polygons)
    .where(and(eq(polygons.id, polygonId), isNull(polygons.deletedAt)));
  if (!polygon) return false;
  const geometry = PolygonGeometry.parse(JSON.parse(polygon.geometry));
  const grid = polygon.gridOrigin ? gridOf(geometry, polygon.gridOrigin) : { origin: await chooseOrigin(tx, geometry) };
  const update = {
    ...(polygon.gridOrigin ? {} : { gridOrigin: { type: 'Point' as const, coordinates: grid.origin } }),
    ...(polygon.coverage === null && points.some((p) => p.context === 'search') ? { coverage: 0 } : {}),
  };
  if (Object.keys(update).length > 0) await tx.update(polygons).set(update).where(eq(polygons.id, polygonId));
  const added = await saveCells(tx, { polygonId, participationId, cells: coveredCells(grid, points) });
  return added > 0 || 'coverage' in update;
}

/**
 * Turns a batch of a searcher's GPS points into the hex cells they covered (UC-S02, decision 103), in the polygon the
 * searcher was assigned to when each point was recorded (decisions 39 and 72). The points themselves are not kept:
 * only the newest Searching fix, so the next batch continues the walk from it. A batch that arrives late is counted
 * on its own. Returns the polygons where the batch covered new cells or started the search, for their Coverage to be
 * recalculated and shown.
 */
export async function countBatch(
  tx: Tx,
  { participationId, points }: { participationId: string; points: readonly CoveragePoint[] },
): Promise<string[]> {
  if (points.length === 0) return [];
  const sorted = [...points].sort((a, b) => a.recordedAt - b.recordedAt);
  const [participation] = await tx
    .select({ sample: participations.coverageSample })
    .from(participations)
    .where(eq(participations.id, participationId));
  const sample = participation?.sample ?? null;
  const own = await tx.select().from(assignments).where(eq(assignments.participationId, participationId));
  const touched: string[] = [];
  for (const assignment of own) {
    const stretch = sorted.filter((p) => inWindow(assignment, p.recordedAt));
    const first = stretch[0];
    if (!first) continue;
    const before =
      sample && sample.recordedAt < first.recordedAt && inWindow(assignment, sample.recordedAt) ? [sample] : [];
    const counted = await countPolygon(tx, {
      polygonId: assignment.polygonId,
      participationId,
      points: [...before, ...stretch],
    });
    if (counted) touched.push(assignment.polygonId);
  }
  const newest = sorted.filter((p) => p.context === 'search').at(-1);
  if (newest && (!sample || newest.recordedAt > sample.recordedAt)) {
    await tx
      .update(participations)
      .set({ coverageSample: { ...newest, accuracy: newest.accuracy ?? null } })
      .where(eq(participations.id, participationId));
  }
  return [...new Set(touched)].sort();
}
