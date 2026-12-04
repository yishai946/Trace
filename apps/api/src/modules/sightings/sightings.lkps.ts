import { PointGeometry, type LkpPoint } from '@trace/schemas';
import { desc, eq } from 'drizzle-orm';
import type { Db } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { lkpPoints, users } from '../../db/schema';

/** Every LKP the mission had, newest first. The first is the current one (decision 58). */
export async function listLkps(db: Db, missionId: string): Promise<LkpPoint[]> {
  const rows = await db
    .select({
      id: lkpPoints.id,
      position: asGeoJson(lkpPoints.position),
      observedAt: lkpPoints.observedAt,
      sightingId: lkpPoints.sightingId,
      setBy: users.name,
      createdAt: lkpPoints.createdAt,
    })
    .from(lkpPoints)
    .leftJoin(users, eq(users.id, lkpPoints.setBy))
    .where(eq(lkpPoints.missionId, missionId))
    .orderBy(desc(lkpPoints.createdAt));
  return rows.map((row, index) => ({
    id: row.id,
    position: PointGeometry.parse(JSON.parse(row.position)),
    observedAt: row.observedAt.toISOString(),
    current: index === 0,
    sightingId: row.sightingId,
    setBy: row.setBy,
    createdAt: row.createdAt.toISOString(),
  }));
}
