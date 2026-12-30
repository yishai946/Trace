import { areaName, nextAreaNumber } from '@trace/domain';
import type { CreatePolygonsBody, MissionPolygon } from '@trace/schemas';
import { and, eq, inArray } from 'drizzle-orm';
import type { z } from 'zod';
import type { Actor } from '../../auth/auth.plugin';
import { polygons } from '../../db/schema';
import { placesOfAreas } from '../areaNames';
import type { ServiceDeps } from '../serviceDeps';
import { requestTerrainForMission } from '../terrain/terrain.mission';
import { recordEvent } from '../timeline/timeline.service';
import { poaReader } from './polygons.poa';
import { selectPolygons, toPolygon } from './polygons.read';
import { assertValid, lockActiveMission } from './polygons.service';

type CreateManyInput = z.output<typeof CreatePolygonsBody>;

/**
 * Draws several polygons in one request (UC-C06), all or none: the areas of a proposal. One lock, one read of the names
 * in use and one terrain request for the mission, instead of one of each per polygon.
 */
export async function createPolygons(
  deps: ServiceDeps,
  missionId: string,
  input: CreateManyInput,
  actor: Actor,
): Promise<MissionPolygon[]> {
  const { db, realtime } = deps;
  await Promise.all(input.polygons.map(({ geometry }) => assertValid(db, geometry)));
  // Only the areas that came with neither a name nor a place are looked up.
  const unnamed = input.polygons.filter((polygon) => !polygon.name && !polygon.place);
  const found = await placesOfAreas(
    deps,
    missionId,
    unnamed.map((polygon) => polygon.geometry),
  );
  const places = new Map(unnamed.map((polygon, i) => [polygon, found[i]]));
  const poaOf = await poaReader(db, missionId);
  const { created, events } = await db.transaction(async (tx) => {
    await lockActiveMission(tx, missionId);
    // Deleted polygons count, so a number is never reused within the mission.
    const used = (await tx.select({ name: polygons.name }).from(polygons).where(eq(polygons.missionId, missionId))).map(
      (row) => row.name,
    );
    const ids: string[] = [];
    const events = [];
    for (const polygon of input.polygons) {
      const name = polygon.name ?? areaName(nextAreaNumber(used), polygon.place ?? places.get(polygon));
      used.push(name);
      const [row] = await tx
        .insert(polygons)
        .values({ missionId, name, geometry: polygon.geometry, poaAtCreation: poaOf(polygon.geometry) })
        .returning({ id: polygons.id });
      if (!row) throw new Error('Polygon insert returned no row');
      events.push(
        await recordEvent(tx, {
          missionId,
          actor,
          type: 'polygon.created',
          subject: { kind: 'polygon', id: row.id, label: name },
          details: {},
        }),
      );
      ids.push(row.id);
    }
    const rows = await selectPolygons(tx).where(and(eq(polygons.missionId, missionId), inArray(polygons.id, ids)));
    const byId = new Map(rows.map((row) => [row.id, toPolygon(row)]));
    return { created: ids.flatMap((id) => byId.get(id) ?? []), events };
  });
  for (const polygon of created) realtime.publish({ type: 'polygon.saved', missionId, polygon });
  for (const event of events) realtime.publish({ type: 'timeline.recorded', missionId, event });
  await requestTerrainForMission(deps, missionId);
  return created;
}
