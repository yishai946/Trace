import { areaSquareMeters, HEX_AREA_SQUARE_METERS, type Polygon } from '@trace/geo';
import { PolygonGeometry, type TimelineEvent } from '@trace/schemas';
import { and, eq, isNull } from 'drizzle-orm';
import type { Tx } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { assignments, polygons } from '../../db/schema';
import type { ServiceDeps } from '../serviceDeps';
import { recordCoverageThresholds } from './polygons.coverageAlerts';
import { countCoveredCells, gridOf } from './polygons.coverageCells';
import { countPoints } from './polygons.coverageCount';
import { loadCoverageState, saveCoverageState } from './polygons.coverageState';
import { selectPolygons, toPolygon } from './polygons.read';

/** What a recalculation changed: the polygons whose Coverage differs, and the threshold alerts it recorded. */
export interface CoverageUpdate {
  polygonIds: string[];
  events: TimelineEvent[];
}

/**
 * Coverage in whole percent from the covered hex cells (decisions 11, 39, 41, 57, 72): the area they make up divided by
 * the polygon's area, capped at 100 and rounded down.
 */
function coveragePercentOfCells(polygon: Polygon, covered: number): number {
  const total = areaSquareMeters(polygon);
  if (total <= 0) return 0;
  return Math.min(100, Math.floor(((covered * HEX_AREA_SQUARE_METERS) / total) * 100 + 1e-6)); // 1e-6: float noise must not round an exact percent down
}

/**
 * Brings a polygon's Coverage Estimate up to date and saves it (UC-S02). Only the points stored since the last
 * recalculation are counted, added to the searched ground kept in `polygon_coverage`; a late point rebuilds the ground
 * from the stored points (see `countPoints`). Null until a Searching point exists. Records the 80% / 90% thresholds it
 * newly reached (UC-S02). Returns whether the saved value changed and the alerts it recorded, for the caller to publish
 * after the commit. The polygon row is locked, so two recalculations together leave the result of the last one, which
 * sees every point.
 */
export async function refreshCoverage(
  tx: Tx,
  polygonId: string,
): Promise<{ changed: boolean; counted: boolean; events: TimelineEvent[] }> {
  const [polygon] = await tx
    .select({
      missionId: polygons.missionId,
      name: polygons.name,
      geometry: asGeoJson(polygons.geometry),
      gridOrigin: asGeoJson(polygons.gridOrigin),
      coverage: polygons.coverage,
    })
    .from(polygons)
    .where(and(eq(polygons.id, polygonId), isNull(polygons.deletedAt)))
    .for('update');
  if (!polygon) return { changed: false, counted: false, events: [] };
  const geometry = PolygonGeometry.parse(JSON.parse(polygon.geometry));
  const grid = gridOf(geometry, polygon.gridOrigin);
  if (!polygon.gridOrigin) {
    await tx
      .update(polygons)
      .set({ gridOrigin: { type: 'Point', coordinates: grid.origin } })
      .where(eq(polygons.id, polygonId));
  }
  const stored = await loadCoverageState(tx, polygonId);
  const state = await countPoints(tx, polygonId, stored, grid);
  await saveCoverageState(tx, polygonId, state);
  // The searched ground grew when points were counted, even if the whole percent did not move.
  const counted = JSON.stringify(state.cursors) !== JSON.stringify(stored?.cursors ?? {});
  const next = state.searched
    ? coveragePercentOfCells(geometry, await countCoveredCells(tx, { polygonId, polygon: geometry, grid }))
    : null;
  if (next === polygon.coverage) return { changed: false, counted, events: [] };
  await tx.update(polygons).set({ coverage: next }).where(eq(polygons.id, polygonId));
  const events = await recordCoverageThresholds(tx, {
    missionId: polygon.missionId,
    id: polygonId,
    name: polygon.name,
    coverage: next,
  });
  return { changed: true, counted, events };
}

/**
 * The polygons whose Coverage a new batch of points can change: those the searcher was assigned to at the time of
 * one of the points, however long ago (a late batch lands in the past).
 */
export async function polygonsOfPoints(
  tx: Tx,
  { participationId, recordedAt }: { participationId: string; recordedAt: Date[] },
): Promise<string[]> {
  const times = recordedAt.map((at) => at.getTime());
  const own = await tx
    .select({ polygonId: assignments.polygonId, from: assignments.assignedAt, to: assignments.endedAt })
    .from(assignments)
    .where(eq(assignments.participationId, participationId));
  const affected = new Set(
    own
      .filter(({ from, to }) => times.some((at) => at >= from.getTime() && (!to || at < to.getTime())))
      .map(({ polygonId }) => polygonId),
  );
  return [...affected].sort();
}

/**
 * Tells the mission's members the new Coverage of the polygons that changed, and the commander the threshold alerts
 * recorded (after the transaction committed).
 */
export async function publishCoverage(
  { db, realtime }: Pick<ServiceDeps, 'db' | 'realtime'>,
  missionId: string,
  { polygonIds, events }: CoverageUpdate,
) {
  for (const polygonId of polygonIds) {
    const [row] = await selectPolygons(db).where(and(eq(polygons.id, polygonId), isNull(polygons.deletedAt)));
    if (row) realtime.publish({ type: 'polygon.saved', missionId, polygon: toPolygon(row) });
  }
  for (const event of events) realtime.publish({ type: 'timeline.recorded', missionId, event });
}

/** Recalculates one polygon's Coverage in a transaction of its own and tells the mission what changed. */
export async function updatePolygonCoverage(deps: ServiceDeps, polygonId: string): Promise<void> {
  const result = await deps.db.transaction(async (tx) => {
    const [polygon] = await tx
      .select({ missionId: polygons.missionId })
      .from(polygons)
      .where(and(eq(polygons.id, polygonId), isNull(polygons.deletedAt)));
    if (!polygon) return null;
    const { changed, counted, events } = await refreshCoverage(tx, polygonId);
    // The map draws the searched ground too, so a polygon whose ground grew is sent again even at the same percent.
    return { missionId: polygon.missionId, update: { polygonIds: changed || counted ? [polygonId] : [], events } };
  });
  if (result) await publishCoverage(deps, result.missionId, result.update);
}

/** What schedules a polygon's recalculation in the background, once per polygon however many batches arrived. */
export interface CoverageScheduler {
  schedule(polygonId: string): Promise<void>;
}

/**
 * Recalculates the polygons a batch touched: in the background when a scheduler is given, else right away. The points
 * are already saved, so a scheduler that fails is not an error of the upload (a retry would find only duplicates and
 * schedule nothing): the polygon is recalculated now instead, and a failure there is logged.
 */
export async function requestCoverage(deps: ServiceDeps, polygonIds: readonly string[]): Promise<void> {
  for (const polygonId of polygonIds) {
    try {
      if (deps.coverageScheduler) await deps.coverageScheduler.schedule(polygonId);
      else await updatePolygonCoverage(deps, polygonId);
      continue;
    } catch (error) {
      if (!deps.coverageScheduler) throw error;
      deps.log.warn({ err: error, polygonId }, 'Coverage could not be scheduled, recalculating now');
    }
    await updatePolygonCoverage(deps, polygonId);
  }
}
