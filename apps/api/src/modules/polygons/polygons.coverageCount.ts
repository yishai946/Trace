import { extendSearchedArea, type CoveragePoint } from '@trace/geo';
import { PointGeometry } from '@trace/schemas';
import { and, asc, eq, gt, gte, lt, type SQL } from 'drizzle-orm';
import type { Tx } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { assignments, polygonCells, trackPoints } from '../../db/schema';
import { coveredCells, saveCells, type Grid } from './polygons.coverageCells';
import { EMPTY_STATE, type CoverageState, type Cursor } from './polygons.coverageState';

/** How many points are counted at a time, so a long route never sits in memory whole. */
const PAGE = 1000;

type Assignment = typeof assignments.$inferSelect;

/** The points recorded while the searcher was assigned to the polygon (decisions 39 and 72). */
const windowOf = ({ participationId, assignedAt, endedAt }: Assignment): SQL | undefined =>
  and(
    eq(trackPoints.participationId, participationId),
    gte(trackPoints.recordedAt, assignedAt),
    endedAt ? lt(trackPoints.recordedAt, endedAt) : undefined,
  );

/** Whether a point reached the database after the cursor was set but is dated before it: it changes segments already counted. */
async function hasLatePoint(tx: Tx, assignment: Assignment, cursor: Cursor): Promise<boolean> {
  const [late] = await tx
    .select({ id: trackPoints.id })
    .from(trackPoints)
    .where(
      and(
        windowOf(assignment),
        gt(trackPoints.id, cursor.maxId),
        lt(trackPoints.recordedAt, new Date(cursor.point.recordedAt)),
      ),
    )
    .limit(1);
  return !!late;
}

/** Counts the points of one assignment that follow its cursor, a page at a time. */
async function countAssignment(
  tx: Tx,
  assignment: Assignment,
  state: CoverageState,
  grid: Grid,
): Promise<CoverageState> {
  let { area, searched } = state;
  let cursor: Cursor | undefined = state.cursors[assignment.id];
  for (;;) {
    const rows = await tx
      .select({
        id: trackPoints.id,
        position: asGeoJson(trackPoints.position),
        recordedAt: trackPoints.recordedAt,
        accuracy: trackPoints.accuracy,
        context: trackPoints.context,
      })
      .from(trackPoints)
      .where(
        and(windowOf(assignment), cursor ? gt(trackPoints.recordedAt, new Date(cursor.point.recordedAt)) : undefined),
      )
      .orderBy(asc(trackPoints.recordedAt))
      .limit(PAGE);
    if (rows.length === 0) break;
    const points: CoveragePoint[] = rows.map((row) => ({
      position: PointGeometry.parse(JSON.parse(row.position)).coordinates,
      recordedAt: row.recordedAt.getTime(),
      accuracy: row.accuracy,
      context: row.context,
    }));
    const next = extendSearchedArea(area, cursor?.point ?? null, points);
    await saveCells(tx, {
      polygonId: assignment.polygonId,
      participationId: assignment.participationId,
      cells: coveredCells(grid, cursor ? [cursor.point, ...points] : points),
    });
    const last = points[points.length - 1];
    if (!last) break;
    area = next.area;
    searched = searched || points.some((point) => point.context === 'search');
    cursor = {
      point: { ...last, accuracy: last.accuracy ?? null },
      maxId: Math.max(cursor?.maxId ?? 0, ...rows.map((row) => row.id)),
    };
    if (rows.length < PAGE) break;
  }
  return {
    area,
    searched,
    cellsCounted: true,
    cursors: cursor ? { ...state.cursors, [assignment.id]: cursor } : state.cursors,
  };
}

/**
 * Brings the counted ground up to date with the stored points: only the points after each assignment's cursor are
 * counted. A point that arrived late (dated before a cursor) changes segments already counted, so then the whole
 * polygon is counted again from the points, in pages.
 */
export async function countPoints(
  tx: Tx,
  polygonId: string,
  stored: CoverageState | null,
  grid: Grid,
): Promise<CoverageState> {
  const own = await tx.select().from(assignments).where(eq(assignments.polygonId, polygonId));
  let state = stored?.cellsCounted ? stored : EMPTY_STATE;
  for (const assignment of own) {
    const cursor = state.cursors[assignment.id];
    if (cursor && (await hasLatePoint(tx, assignment, cursor))) {
      state = EMPTY_STATE;
      break;
    }
  }
  // Counting again from the points: the cells are rebuilt too, so none stays from a window that no longer holds.
  if (state === EMPTY_STATE) await tx.delete(polygonCells).where(eq(polygonCells.polygonId, polygonId));
  for (const assignment of own) state = await countAssignment(tx, assignment, state, grid);
  return state;
}
