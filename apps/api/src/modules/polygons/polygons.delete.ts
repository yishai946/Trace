import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { DeletePolygonsResponse } from '@trace/schemas';
import type { Actor } from '../../auth/auth.plugin';
import type { Tx } from '../../db';
import { polygons } from '../../db/schema';
import { AppError } from '../../errors';
import type { ServiceDeps } from '../serviceDeps';
import { recordEvent } from '../timeline/timeline.service';
import { selectPolygons, type PolygonRow } from './polygons.read';
import { findPolygon, lockActiveMission } from './polygons.service';

/** Soft-deletes one polygon and records it in the timeline: the history stays. */
async function markDeleted(tx: Tx, missionId: string, polygon: PolygonRow, actor: Actor) {
  await tx.update(polygons).set({ deletedAt: new Date() }).where(eq(polygons.id, polygon.id));
  return recordEvent(tx, {
    missionId,
    actor,
    type: 'polygon.deleted',
    subject: { kind: 'polygon', id: polygon.id, label: polygon.name },
    details: {},
  });
}

type DeleteEvent = Awaited<ReturnType<typeof markDeleted>>;

function publishDeleted(realtime: ServiceDeps['realtime'], missionId: string, polygonId: string, event: DeleteEvent) {
  realtime.publish({ type: 'polygon.deleted', missionId, polygonId });
  realtime.publish({ type: 'timeline.recorded', missionId, event });
}

/** Removes a polygon from the active map (UC-C06). Blocked while a searcher has an open task; history stays. */
export async function deletePolygon(
  { db, realtime }: ServiceDeps,
  missionId: string,
  polygonId: string,
  actor: Actor,
): Promise<void> {
  const event = await db.transaction(async (tx) => {
    await lockActiveMission(tx, missionId);
    const polygon = await findPolygon(tx, missionId, polygonId);
    if (polygon.activeSearchers > 0) {
      throw new AppError(409, 'POLYGON_HAS_ACTIVE_SEARCHERS', 'A polygon with active searchers cannot be deleted', {
        activeSearchers: polygon.activeSearchers,
      });
    }
    return markDeleted(tx, missionId, polygon, actor);
  });
  publishDeleted(realtime, missionId, polygonId, event);
}

/**
 * Removes several polygons in one transaction, by the rule of {@link deletePolygon}: one with an open search task stays
 * and is returned in `keptIds`. A polygon that is already gone is skipped.
 */
export async function deletePolygons(
  { db, realtime }: ServiceDeps,
  missionId: string,
  polygonIds: string[],
  actor: Actor,
): Promise<DeletePolygonsResponse> {
  const { deleted, keptIds } = await db.transaction(async (tx) => {
    await lockActiveMission(tx, missionId);
    const rows = await selectPolygons(tx)
      .where(and(isNull(polygons.deletedAt), eq(polygons.missionId, missionId), inArray(polygons.id, polygonIds)))
      .orderBy(asc(polygons.createdAt));
    const deleted: { id: string; event: DeleteEvent }[] = [];
    // One after another: a transaction has one connection.
    for (const polygon of rows.filter((row) => row.activeSearchers === 0)) {
      deleted.push({ id: polygon.id, event: await markDeleted(tx, missionId, polygon, actor) });
    }
    return { deleted, keptIds: rows.filter((row) => row.activeSearchers > 0).map((row) => row.id) };
  });
  for (const { id, event } of deleted) publishDeleted(realtime, missionId, id, event);
  return { deletedIds: deleted.map(({ id }) => id), keptIds };
}
