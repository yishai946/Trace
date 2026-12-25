import { areaSquareMeters, HEX_AREA_SQUARE_METERS, type Polygon } from '@trace/geo';
import { PolygonGeometry, type TimelineEvent } from '@trace/schemas';
import { and, eq, isNull } from 'drizzle-orm';
import type { Tx } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { polygons } from '../../db/schema';
import type { ServiceDeps } from '../serviceDeps';
import { requestProbability } from '../probability';
import { recordCoverageThresholds } from './polygons.coverageAlerts';
import { countCoveredCells, gridOf } from './polygons.coverageCells';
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
 * Brings a polygon's Coverage up to date from its covered hex cells and saves it (UC-S02, decision 103). Null until a
 * Searching point landed in the polygon. Records the 80% / 90% thresholds it newly reached (UC-S02). Returns whether
 * the saved value changed and the alerts it recorded, for the caller to publish after the commit. The polygon row is
 * locked, so two recalculations together leave the result of the last one.
 */
export async function refreshCoverage(
  tx: Tx,
  polygonId: string,
): Promise<{ changed: boolean; events: TimelineEvent[] }> {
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
  if (!polygon || polygon.coverage === null) return { changed: false, events: [] };
  const geometry = PolygonGeometry.parse(JSON.parse(polygon.geometry));
  const grid = gridOf(geometry, polygon.gridOrigin);
  const next = coveragePercentOfCells(geometry, await countCoveredCells(tx, { polygonId, polygon: geometry, grid }));
  if (next === polygon.coverage) return { changed: false, events: [] };
  await tx.update(polygons).set({ coverage: next }).where(eq(polygons.id, polygonId));
  const events = await recordCoverageThresholds(tx, {
    missionId: polygon.missionId,
    id: polygonId,
    name: polygon.name,
    coverage: next,
  });
  return { changed: true, events };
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
    const { events } = await refreshCoverage(tx, polygonId);
    // The map draws the covered cells too, and a batch may have added some without moving the whole percent.
    return { missionId: polygon.missionId, update: { polygonIds: [polygonId], events } };
  });
  if (!result) return;
  await publishCoverage(deps, result.missionId, result.update);
  // The searched ground lowers the probability of the cells it went through (UC-S06); one job per mission, so a burst of
  // batches from many searchers is one update and one event.
  await requestProbability(deps, result.missionId);
}

/** What schedules a polygon's recalculation in the background, once per polygon however many batches arrived. */
export interface CoverageScheduler {
  schedule(polygonId: string): Promise<void>;
}

/**
 * Recalculates the polygons a batch touched: in the background when a scheduler is given, else right away. The cells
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
