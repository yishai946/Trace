import { activeSeconds } from '@trace/domain';
import type { ActivitySummary } from '@trace/schemas';
import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { Db } from '../../db';
import { participations, reports, sightings, timelineEvents } from '../../db/schema';
import { notFound } from '../../errors';

const ACTIVITY_EVENTS = ['participant.joined', 'participant.ended'] as const;

/**
 * The searcher's own activity, summed up once it ended (Fm13), whether the mission is still active or not. Counts
 * only their own reports and sightings. 404 while they still take part.
 */
export async function getActivitySummary(
  db: Db,
  { missionId, searcherId, userId }: { missionId: string; searcherId: string; userId: string },
): Promise<ActivitySummary> {
  const [participation] = await db
    .select({ id: participations.id, status: participations.status, joinedAt: participations.joinedAt })
    .from(participations)
    .where(and(eq(participations.missionId, missionId), eq(participations.searcherId, searcherId)));
  if (participation?.status !== 'ended') throw notFound('Ended activity');

  const [events, reportCount, sightingCount] = await Promise.all([
    listActivityEvents(db, missionId, participation.id),
    db.$count(reports, and(eq(reports.missionId, missionId), eq(reports.reportedBy, userId))),
    db.$count(sightings, and(eq(sightings.missionId, missionId), eq(sightings.reportedBy, userId))),
  ]);
  return { activeSeconds: activeSeconds(participation.joinedAt, events), reportCount, sightingCount };
}

/** When the searcher joined and ended their activity, oldest first, as the Timeline records it. */
async function listActivityEvents(db: Db, missionId: string, participationId: string) {
  const rows = await db
    .select({ type: timelineEvents.type, occurredAt: timelineEvents.occurredAt })
    .from(timelineEvents)
    .where(
      and(
        eq(timelineEvents.missionId, missionId),
        inArray(timelineEvents.type, [...ACTIVITY_EVENTS]),
        eq(sql`${timelineEvents.subject} ->> 'id'`, participationId),
      ),
    )
    .orderBy(asc(timelineEvents.occurredAt), asc(timelineEvents.seq));
  return rows.flatMap(({ type, occurredAt }) =>
    type === 'participant.joined' || type === 'participant.ended' ? [{ type, occurredAt }] : [],
  );
}
