import type { PolygonScanRoutes } from '@trace/schemas';
import { asc, eq } from 'drizzle-orm';
import type { Db } from '../../db';
import { participations, scanRoutes } from '../../db/schema';
import { polygonOf } from './scanRoutes.propose';

/** The approved routes of a polygon, by the searchers' callsigns; empty while it has none (UC-C27). */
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
