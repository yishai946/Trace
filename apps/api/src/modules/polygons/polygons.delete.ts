import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import type { DeletePolygonsResponse, TimelineEvent } from '@trace/schemas';
import type { Actor } from '../../auth/auth.plugin';
import type { Tx } from '../../db';
import { polygons } from '../../db/schema';
import { AppError } from '../../errors';
import type { ServiceDeps } from '../serviceDeps';
import { recordEvents } from '../timeline/timeline.service';
import { selectPolygons, type PolygonRow } from './polygons.read';
import { findPolygon, lockActiveMission } from './polygons.service';

/** Soft-deletes polygons and records each in the timeline: the history stays. The same few queries for any number. */
async function markDeleted(tx: Tx, missionId: string, rows: PolygonRow[], actor: Actor) {
  if (rows.length === 0) return [];
  const ids = rows.map((row) => row.id);
  await tx.update(polygons).set({ deletedAt: new Date() }).where(inArray(polygons.id, ids));
  return recordEvents(
    tx,
    { missionId, actor },
    rows.map((row) => ({
      type: 'polygon.deleted',
      subject: { kind: 'polygon', id: row.id, label: row.name },
      details: {},
    })),
  );
}

function publishDeleted(realtime: ServiceDeps['realtime'], missionId: string, events: TimelineEvent[]) {
  for (const event of events) {
    realtime.publish({ type: 'polygon.deleted', missionId, polygonId: event.subject.id });
    realtime.publish({ type: 'timeline.recorded', missionId, event });
  }
}

/** Removes a polygon from the active map (UC-C06). Blocked while a searcher has an open task; history stays. */
export async function deletePolygon(
  { db, realtime }: ServiceDeps,
  missionId: string,
  polygonId: string,
  actor: Actor,
): Promise<void> {
  const events = await db.transaction(async (tx) => {
    await lockActiveMission(tx, missionId);
    const polygon = await findPolygon(tx, missionId, polygonId);
    if (polygon.activeSearchers > 0) {
      throw new AppError(409, 'POLYGON_HAS_ACTIVE_SEARCHERS', 'A polygon with active searchers cannot be deleted', {
        activeSearchers: polygon.activeSearchers,
      });
    }
    return markDeleted(tx, missionId, [polygon], actor);
  });
  publishDeleted(realtime, missionId, events);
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
  const { events, deletedIds, keptIds } = await db.transaction(async (tx) => {
    await lockActiveMission(tx, missionId);
    const rows = await selectPolygons(tx)
      .where(and(isNull(polygons.deletedAt), eq(polygons.missionId, missionId), inArray(polygons.id, polygonIds)))
      .orderBy(asc(polygons.createdAt));
    const free = rows.filter((row) => row.activeSearchers === 0);
    return {
      events: await markDeleted(tx, missionId, free, actor),
      deletedIds: free.map((row) => row.id),
      keptIds: rows.filter((row) => row.activeSearchers > 0).map((row) => row.id),
    };
  });
  publishDeleted(realtime, missionId, events);
  return { deletedIds, keptIds };
}
