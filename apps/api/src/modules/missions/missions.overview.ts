import type { MissionOverview } from '@trace/schemas';
import { and, count, eq, isNull, isNotNull, sql, type SQL } from 'drizzle-orm';
import type { Actor } from '../../auth/auth.plugin';
import type { Db } from '../../db';
import { missions, participations, polygons } from '../../db/schema';

/**
 * The searcher count and Coverage of each of the commander's missions, in two grouped queries however many missions
 * there are. The count is everyone who took part, so it still reads right once the mission ended. Coverage is the average
 * of the polygons' Coverage weighted by their area; polygons without one yet and deleted ones do not count.
 */
export async function listMissionOverviews(db: Db, actor: Actor): Promise<MissionOverview[]> {
  if (actor.role !== 'commander') return [];
  return missionOverviews(db, eq(missions.commanderId, actor.userId));
}

/** The same overviews for whichever missions `own` selects: an admin's list asks for any set of them (UC-C30). */
export async function missionOverviews(db: Db, own: SQL | undefined): Promise<MissionOverview[]> {
  const searchers = await db
    .select({ missionId: missions.id, searchers: count(participations.id) })
    .from(missions)
    .leftJoin(participations, eq(participations.missionId, missions.id))
    .where(own)
    .groupBy(missions.id);
  const area = sql`ST_Area(${polygons.geometry}::geography)`;
  const coverage = await db
    .select({
      missionId: polygons.missionId,
      value: sql<number | null>`sum(${polygons.coverage} * ${area}) / nullif(sum(${area}), 0)`.mapWith(Number),
    })
    .from(polygons)
    .innerJoin(missions, eq(missions.id, polygons.missionId))
    .where(and(own, isNull(polygons.deletedAt), isNotNull(polygons.coverage)))
    .groupBy(polygons.missionId);
  const byMission = new Map(coverage.map((row) => [row.missionId, Math.round(row.value)]));
  return searchers.map((row) => ({
    missionId: row.missionId,
    searcherCount: row.searchers,
    coverage: byMission.get(row.missionId) ?? null,
  }));
}
