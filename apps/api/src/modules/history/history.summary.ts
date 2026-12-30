import { isMissionEnded } from '@trace/domain';
import type { ActivitySummary } from '@trace/schemas';
import { and, eq } from 'drizzle-orm';
import type { Db } from '../../db';
import { missions, participations, reports, sightings } from '../../db/schema';
import { notFound } from '../../errors';

/**
 * The searcher's own activity, summed up once it ended (Fm13), whether the mission is still active or not. Counts
 * only their own search time, reports and sightings. 404 while they still take part.
 */
export async function getActivitySummary(
  db: Db,
  { missionId, searcherId, userId }: { missionId: string; searcherId: string; userId: string },
): Promise<ActivitySummary> {
  const [participation] = await db
    .select({
      status: participations.status,
      missionStatus: missions.status,
      searchSeconds: participations.searchedSeconds,
    })
    .from(participations)
    .innerJoin(missions, eq(missions.id, participations.missionId))
    .where(and(eq(participations.missionId, missionId), eq(participations.searcherId, searcherId)));
  if (!participation || (participation.status !== 'ended' && !isMissionEnded(participation.missionStatus))) {
    throw notFound('Ended activity');
  }

  const [reportCount, sightingCount] = await Promise.all([
    db.$count(reports, and(eq(reports.missionId, missionId), eq(reports.reportedBy, userId))),
    db.$count(sightings, and(eq(sightings.missionId, missionId), eq(sightings.reportedBy, userId))),
  ]);
  return { searchSeconds: participation.searchSeconds, reportCount, sightingCount };
}
