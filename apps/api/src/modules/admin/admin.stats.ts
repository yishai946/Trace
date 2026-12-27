import { summarizeMissions } from '@trace/domain';
import type { AdminStats, AdminStatsQuery } from '@trace/schemas';
import { and, count, gte, inArray, lte } from 'drizzle-orm';
import type { Db } from '../../db';
import { missions, sosAlerts } from '../../db/schema';
import { missionOverviews } from '../missions/missions.overview';

/**
 * UC-C30: summary numbers for the missions opened in a date range, in three queries however many there are. The rows
 * hold counts and one category each: no name, photo, position or message is read (decision 121).
 */
export async function missionStats(db: Db, { from, to }: AdminStatsQuery): Promise<AdminStats> {
  const where = and(
    from ? gte(missions.createdAt, new Date(from)) : undefined,
    to ? lte(missions.createdAt, new Date(to)) : undefined,
  );
  const rows = await db
    .select({
      id: missions.id,
      status: missions.status,
      createdAt: missions.createdAt,
      endedAt: missions.endedAt,
      lpbCategory: missions.lpbCategory,
    })
    .from(missions)
    .where(where);
  const ids = rows.map((row) => row.id);
  if (ids.length === 0) return summarizeMissions([]);
  const [overviews, sos] = await Promise.all([
    missionOverviews(db, inArray(missions.id, ids)),
    db
      .select({ missionId: sosAlerts.missionId, total: count() })
      .from(sosAlerts)
      .where(inArray(sosAlerts.missionId, ids))
      .groupBy(sosAlerts.missionId),
  ]);
  const overviewOf = new Map(overviews.map((overview) => [overview.missionId, overview]));
  const sosOf = new Map(sos.map((row) => [row.missionId, row.total]));
  return summarizeMissions(
    rows.map((row) => ({
      status: row.status,
      createdAt: row.createdAt,
      endedAt: row.endedAt,
      lpbCategory: row.lpbCategory,
      searcherCount: overviewOf.get(row.id)?.searcherCount ?? 0,
      coverage: overviewOf.get(row.id)?.coverage ?? null,
      sosCount: sosOf.get(row.id) ?? 0,
    })),
  );
}
