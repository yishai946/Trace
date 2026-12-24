import type { OwnScanRoute, PolygonScanRoutes } from '@trace/schemas';
import { and, asc, eq } from 'drizzle-orm';
import type { Db } from '../../db';
import { participations, scanRoutes } from '../../db/schema';
import { polygonOf } from './scanRoutes.propose';

/** The approved routes of a polygon, by the searchers' callsigns; empty while it has none (#605). */
export async function readScanRoutes(db: Db, missionId: string, polygonId: string): Promise<PolygonScanRoutes> {
  await polygonOf(db, missionId, polygonId);
  const rows = await db
    .select({
      participantId: scanRoutes.participationId,
      route: scanRoutes.route,
      walkSeconds: scanRoutes.walkSeconds,
      lengthMeters: scanRoutes.lengthMeters,
      meanGradePercent: scanRoutes.meanGradePercent,
      spacingMeters: scanRoutes.spacingMeters,
      approvedAt: scanRoutes.approvedAt,
      stale: scanRoutes.stale,
    })
    .from(scanRoutes)
    .innerJoin(participations, eq(participations.id, scanRoutes.participationId))
    .where(eq(scanRoutes.polygonId, polygonId))
    .orderBy(asc(participations.callsign));
  const first = rows[0];
  return {
    polygonId,
    spacingMeters: first?.spacingMeters ?? null,
    approvedAt: first?.approvedAt.toISOString() ?? null,
    stale: rows.some((row) => row.stale),
    routes: rows.map(({ participantId, route, walkSeconds, lengthMeters, meanGradePercent }) => ({
      participantId,
      route: { type: 'MultiLineString', coordinates: route },
      walkSeconds,
      lengthMeters,
      meanGradePercent,
    })),
  };
}

/**
 * The signed-in searcher's own route in the polygon they are assigned to now, or null (#688). A route left in a
 * polygon they were moved out of is not theirs to walk any more.
 */
export async function readOwnScanRoute(
  db: Db,
  input: { missionId: string; searcherId: string },
): Promise<OwnScanRoute> {
  const [row] = await db
    .select({
      participantId: scanRoutes.participationId,
      polygonId: scanRoutes.polygonId,
      route: scanRoutes.route,
      walkSeconds: scanRoutes.walkSeconds,
      lengthMeters: scanRoutes.lengthMeters,
      meanGradePercent: scanRoutes.meanGradePercent,
      stale: scanRoutes.stale,
    })
    .from(scanRoutes)
    .innerJoin(participations, eq(participations.id, scanRoutes.participationId))
    .where(
      and(
        eq(participations.missionId, input.missionId),
        eq(participations.searcherId, input.searcherId),
        eq(participations.status, 'assigned'),
        eq(participations.polygonId, scanRoutes.polygonId),
      ),
    );
  if (!row) return { route: null };
  const { polygonId, stale, participantId, route, walkSeconds, lengthMeters, meanGradePercent } = row;
  return {
    route: {
      polygonId,
      stale,
      route: {
        participantId,
        route: { type: 'MultiLineString', coordinates: route },
        walkSeconds,
        lengthMeters,
        meanGradePercent,
      },
    },
  };
}
