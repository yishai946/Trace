import type { PolygonScanRoutes, SaveScanRoutesBody, SearcherOfflineDetails } from '@trace/schemas';
import { and, eq, sql } from 'drizzle-orm';
import type { Actor } from '../../auth/auth.plugin';
import type { Tx } from '../../db';
import { SRID } from '../../db/geometry';
import { participations, polygons, scanRoutes } from '../../db/schema';
import { AppError } from '../../errors';
import { findPolygon, lockActiveMission } from '../polygons/polygons.service';
import type { ServiceDeps } from '../serviceDeps';
import { searchersOfPolygon } from './scanRoutes.propose';
import { readScanRoutes } from './scanRoutes.read';

/** How far a route point may lie outside the polygon, meters: rounding of the coordinates, not a way around it. */
const OUTSIDE_TOLERANCE_METERS = 1;

const invalid = (message: string) => new AppError(400, 'VALIDATION_ERROR', message);

/**
 * Under the mission lock, so an assignment or a boundary saved meanwhile is seen: every searcher of the polygon has
 * exactly one route, and every route, between its points too, stays inside the polygon (PostGIS on the stored
 * boundary, within the tolerance).
 */
async function checkRoutes(tx: Tx, input: { missionId: string; polygonId: string; body: SaveScanRoutesBody }) {
  const { missionId, polygonId, body } = input;
  await findPolygon(tx, missionId, polygonId);
  const assigned = await tx
    .select({ id: participations.id })
    .from(participations)
    .where(and(eq(participations.polygonId, polygonId), eq(participations.status, 'assigned')));
  const assignedIds = assigned.map((p) => p.id);
  const ids = body.routes.map((r) => r.participantId);
  if (
    new Set(ids).size !== ids.length ||
    ids.length !== assignedIds.length ||
    ids.some((id) => !assignedIds.includes(id))
  ) {
    throw invalid('Every searcher assigned to the polygon needs exactly one route');
  }
  const routes = JSON.stringify(body.routes.map((r) => r.route));
  const [row] = await tx.execute<{ outside: number }>(sql`
    select count(*)::int as outside
    from jsonb_array_elements(${routes}::jsonb) as r(route), ${polygons} p
    where p.id = ${polygonId}
      and not ST_Covers(
        ST_Buffer(p.geometry::geography, ${OUTSIDE_TOLERANCE_METERS})::geometry,
        ST_SetSRID(ST_GeomFromGeoJSON(r.route), ${SRID})
      )`);
  if ((row?.outside ?? 0) > 0) throw invalid('A route leaves the polygon');
}

/**
 * Saves the routes the commander approved (#605 step 3), replacing the polygon's earlier ones, and sends each
 * searcher of the polygon their own. The task of an Offline searcher does not change (decision 86).
 */
export async function saveScanRoutes(
  deps: ServiceDeps,
  input: { missionId: string; polygonId: string; body: SaveScanRoutesBody; actor: Actor },
): Promise<PolygonScanRoutes> {
  const { db, realtime } = deps;
  const { missionId, polygonId, body, actor } = input;
  const assigned = await searchersOfPolygon(deps, missionId, polygonId);
  const offline = assigned.filter((p) => p.offline);
  if (offline.length > 0) {
    const details: SearcherOfflineDetails = {
      searchers: offline.map((p) => ({ participantId: p.id, callsign: p.callsign, name: p.name })),
    };
    throw new AppError(
      409,
      'SEARCHER_OFFLINE',
      "An Offline searcher's task cannot change until they are back",
      details,
    );
  }
  await db.transaction(async (tx) => {
    await lockActiveMission(tx, missionId);
    await checkRoutes(tx, { missionId, polygonId, body });
    await tx.delete(scanRoutes).where(eq(scanRoutes.polygonId, polygonId));
    await tx.insert(scanRoutes).values(
      body.routes.map((r) => ({
        polygonId,
        participationId: r.participantId,
        route: r.route.coordinates,
        walkSeconds: r.walkSeconds,
        lengthMeters: r.lengthMeters,
        meanGradePercent: r.meanGradePercent,
        spacingMeters: body.spacingMeters,
        approvedBy: actor.userId,
      })),
    );
  });
  const saved = { scanRoutes: await readScanRoutes(db, missionId, polygonId), searchers: assigned };
  realtime.publish({ type: 'scan-routes.saved', missionId, scanRoutes: saved.scanRoutes });
  for (const route of saved.scanRoutes.routes) {
    const searcher = saved.searchers.find((p) => p.id === route.participantId);
    if (searcher) {
      realtime.publish({ type: 'scan-route.assigned', missionId, searcherId: searcher.searcherId, polygonId, route });
    }
  }
  return saved.scanRoutes;
}
