import { acceptsTrackPoints } from '@trace/domain';
import { type TrackPointsBody, type TrackPointsResult } from '@trace/schemas';
import type { LngLat } from '@trace/geo';
import { and, eq, isNull, lt, or } from 'drizzle-orm';
import type { z } from 'zod';
import { participations } from '../../db/schema';
import { notFound, participationEnded } from '../../errors';
import { findParticipant } from '../participants/participants.read';
import { announcePresence, recordPolygonPresence, type PresenceAlert } from './tracking.outOfPolygon';
import { requestCoverage } from '../polygons/polygons.coverage';
import { countBatch } from '../polygons/polygons.coverageCount';
import type { ServiceDeps } from '../serviceDeps';

/**
 * How far past the server's clock a point may be dated and still move the last position. A phone whose clock runs
 * ahead would otherwise freeze the commander's view of the searcher until real time catches up.
 * shortcut: a fixed technical tolerance, not a spec value; revisit with the Lost Tracking time (decision 44, TBD).
 */
export const CLOCK_SKEW_MS = 2 * 60 * 1000;

interface RecordTrackResult extends TrackPointsResult {
  participantId: string;
  /** A reported GPS loss ended with this batch: the commander's view of the searcher changed. */
  gpsBack: boolean;
  /** Polygons whose Coverage this batch can change (UC-S02); recalculated after the commit. */
  coveragePolygons: string[];
  /** The participation's last position after this batch, when the batch moved it forward. */
  moved: { position: LngLat; positionAt: string } | null;
  /** The polygon exit or return the newest position revealed (UC-S04). */
  presence: PresenceAlert | null;
}

/** Tells the commander what the committed batch changed: the position, the Coverage and the alerts. */
async function publishTrack(
  deps: ServiceDeps,
  { missionId, searcherId }: { missionId: string; searcherId: string },
  result: RecordTrackResult,
): Promise<void> {
  const { db, realtime } = deps;
  if (result.moved) {
    realtime.publish({
      type: 'participant.moved',
      missionId,
      participantId: result.participantId,
      searcherId,
      ...result.moved,
    });
  }
  await requestCoverage(deps, result.coveragePolygons);
  if (result.presence) await announcePresence(deps, result.presence);
  if (result.gpsBack) {
    const participant = await findParticipant({ db, realtime }, missionId, result.participantId);
    if (participant) realtime.publish({ type: 'participant.updated', missionId, participant });
  }
}

/**
 * Takes a batch of the searcher's own GPS points (UC-S01): they are counted into the hex cells they covered and not
 * stored (decision 103), so an upload repeated after a lost connection only covers the same cells again. The newest
 * point becomes the participation's last position, unless a newer one is already there or it is dated in the future.
 * A searcher whose activity ended sends nothing.
 */
export async function recordTrackPoints(
  deps: ServiceDeps,
  { missionId, searcherId, body }: { missionId: string; searcherId: string; body: z.output<typeof TrackPointsBody> },
): Promise<TrackPointsResult> {
  const { db } = deps;
  const result: RecordTrackResult = await db.transaction(async (tx) => {
    const [participation] = await tx
      .select({ id: participations.id, status: participations.status })
      .from(participations)
      .where(and(eq(participations.missionId, missionId), eq(participations.searcherId, searcherId)))
      .for('update');
    if (!participation) throw notFound('Mission');
    if (!acceptsTrackPoints(participation.status)) {
      throw participationEnded();
    }

    // The points are not stored (decision 103): they become covered hex cells, and the newest one the last position.
    // A point dated in the future is left out: it would become the bridge to the next batch and block every one after.
    const latest = Date.now() + CLOCK_SKEW_MS;
    const current = body.points.filter((p) => Date.parse(p.recordedAt) <= latest);
    const coveragePolygons = await countBatch(tx, {
      participationId: participation.id,
      points: current.map((p) => ({
        position: p.position,
        recordedAt: Date.parse(p.recordedAt),
        accuracy: p.accuracy,
        context: p.context,
      })),
    });
    const counted = { stored: body.points.length, duplicates: 0 };

    if (current.length === 0) {
      return {
        participantId: participation.id,
        ...counted,
        moved: null,
        gpsBack: false,
        coveragePolygons,
        presence: null,
      };
    }
    const newest = current.reduce((a, b) => (Date.parse(b.recordedAt) > Date.parse(a.recordedAt) ? b : a));
    const newestAt = new Date(newest.recordedAt);
    const [updated] = await tx
      .update(participations)
      .set({ lastPosition: { type: 'Point', coordinates: newest.position }, lastPositionAt: newestAt })
      .where(
        and(
          eq(participations.id, participation.id),
          or(isNull(participations.lastPositionAt), lt(participations.lastPositionAt, newestAt)),
        ),
      )
      .returning({ id: participations.id });
    // A fix newer than a reported loss means GPS is back (decision 42). An older one, sent late, says nothing about now.
    const [gpsBack] = await tx
      .update(participations)
      .set({ gpsUnavailableSince: null })
      .where(and(eq(participations.id, participation.id), lt(participations.gpsUnavailableSince, newestAt)))
      .returning({ id: participations.id });

    const presence = updated
      ? await recordPolygonPresence(tx, {
          participationId: participation.id,
          position: newest.position,
          at: newestAt,
          context: newest.context,
          toleranceMeters: deps.outOfPolygonToleranceMeters ?? 0,
        })
      : null;
    return {
      presence,
      gpsBack: !!gpsBack,
      coveragePolygons,
      participantId: participation.id,
      ...counted,
      moved: updated ? { position: newest.position, positionAt: newestAt.toISOString() } : null,
    };
  });
  await publishTrack(deps, { missionId, searcherId }, result);
  return { stored: result.stored, duplicates: result.duplicates };
}
