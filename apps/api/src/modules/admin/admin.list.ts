import type { AdminMissionItem, AdminMissionPage, AdminMissionsQuery } from '@trace/schemas';
import { PointGeometry } from '@trace/schemas';
import { and, count, desc, eq, gte, inArray, lte, type SQL } from 'drizzle-orm';
import type { Db } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { lkpPoints, missions, users } from '../../db/schema';
import { missionOverviews } from '../missions/missions.overview';

const OUTCOME = { ended_located: 'located', ended_stopped: 'stopped' } as const;

function filtersOf(query: AdminMissionsQuery): SQL | undefined {
  return and(
    query.status ? eq(missions.status, query.status) : undefined,
    query.commanderId ? eq(missions.commanderId, query.commanderId) : undefined,
    query.from ? gte(missions.createdAt, new Date(query.from)) : undefined,
    query.to ? lte(missions.createdAt, new Date(query.to)) : undefined,
  );
}

/** The newest LKP of each mission: only its place and when the missing person was seen there. */
async function lastKnownPoints(db: Db, ids: string[]) {
  if (ids.length === 0) return new Map<string, { position: string; observedAt: Date }>();
  const rows = await db
    .selectDistinctOn([lkpPoints.missionId], {
      missionId: lkpPoints.missionId,
      position: asGeoJson(lkpPoints.position),
      observedAt: lkpPoints.observedAt,
    })
    .from(lkpPoints)
    .where(inArray(lkpPoints.missionId, ids))
    .orderBy(lkpPoints.missionId, desc(lkpPoints.createdAt));
  return new Map(rows.map((row) => [row.missionId, row]));
}

/**
 * UC-C30: the missions of every commander, newest first, in a fixed number of queries however many there are. Only
 * the fields of `AdminMissionItem` are read: the missing person's details never leave the database here (decision 120).
 */
export async function listAllMissions(db: Db, query: AdminMissionsQuery): Promise<AdminMissionPage> {
  const where = filtersOf(query);
  const [totals] = await db.select({ total: count() }).from(missions).where(where);
  const rows = await db
    .select({
      id: missions.id,
      name: missions.name,
      status: missions.status,
      commanderId: missions.commanderId,
      commanderName: users.name,
      createdAt: missions.createdAt,
      endedAt: missions.endedAt,
    })
    .from(missions)
    .innerJoin(users, eq(users.id, missions.commanderId))
    .where(where)
    .orderBy(desc(missions.createdAt), desc(missions.id))
    .limit(query.limit)
    .offset(query.offset);
  const ids = rows.map((row) => row.id);
  const [lkps, overviews] = await Promise.all([
    lastKnownPoints(db, ids),
    ids.length === 0 ? [] : missionOverviews(db, inArray(missions.id, ids)),
  ]);
  const overviewOf = new Map(overviews.map((overview) => [overview.missionId, overview]));
  const items: AdminMissionItem[] = rows.map((row) => {
    const lkp = lkps.get(row.id);
    const overview = overviewOf.get(row.id);
    return {
      id: row.id,
      name: row.name,
      status: row.status,
      outcome: row.status === 'ended_located' || row.status === 'ended_stopped' ? OUTCOME[row.status] : null,
      commander: { id: row.commanderId, name: row.commanderName },
      createdAt: row.createdAt.toISOString(),
      endedAt: row.endedAt?.toISOString() ?? null,
      searcherCount: overview?.searcherCount ?? 0,
      coverage: overview?.coverage ?? null,
      lastKnownPoint: lkp
        ? { position: PointGeometry.parse(JSON.parse(lkp.position)), observedAt: lkp.observedAt.toISOString() }
        : null,
    };
  });
  return { items, total: totals?.total ?? 0 };
}
