import { acceptsTrackPoints } from '@trace/domain';
import {
  PointGeometry,
  type ParticipantTrack,
  type TrackPoint,
  type TrackPointsBody,
  type TrackPointsResult,
} from '@trace/schemas';
import type { LngLat } from '@trace/geo';
import { and, asc, eq, isNull, lt, or } from 'drizzle-orm';
import type { z } from 'zod';
import type { Db } from '../../db';
import { asGeoJson } from '../../db/geometry';
import { participations, trackPoints } from '../../db/schema';
import { notFound, participationEnded } from '../../errors';
import { findParticipant } from '../participants/participants.read';
import { announcePresence, recordPolygonPresence, type PresenceAlert } from './tracking.outOfPolygon';
import { publishCoverage, refreshCoverageOfPoints, type CoverageUpdate } from '../polygons/polygons.coverage';
import type { ServiceDeps } from '../serviceDeps';

/**
 * How far past the server's clock a point may be dated and still move the last position. A phone whose clock runs
 * ahead would otherwise freeze the commander's view of the searcher until real time catches up.
 * shortcut: a fixed technical tolerance, not a spec value; revisit with the Lost Tracking time (decision 44, TBD).
 */
export const CLOCK_SKEW_MS = 2 * 60 * 1000;

interface RecordTrackResult extends TrackPointsResult {
  participantId: string;
  /** The points saved now (not the duplicates), as the commander sees them. */
  storedPoints: TrackPoint[];
  /** A reported GPS loss ended with this batch: the commander's view of the searcher changed. */
  gpsBack: boolean;
  /** Polygons whose Coverage this batch changed, and the threshold alerts it recorded (UC-S02). */
  coverage: CoverageUpdate;
  /** The participation's last position after this batch, when the batch moved it forward. */
  moved: { position: LngLat; positionAt: string } | null;
  /** The polygon exit or return the newest position revealed (UC-S04). */
  presence: PresenceAlert | null;
}

/** Tells the commander what the committed batch changed: the position, the new points, the Coverage and the alerts. */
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
  if (result.storedPoints.length > 0) {
    realtime.publish({
      type: 'participant.tracked',
      missionId,
      participantId: result.participantId,
      points: result.storedPoints,
    });
  }
  await publishCoverage({ db, realtime }, missionId, result.coverage);
  if (result.presence) await announcePresence(deps, result.presence);
  if (result.gpsBack) {
    const participant = await findParticipant({ db, realtime }, missionId, result.participantId);
    if (participant) realtime.publish({ type: 'participant.updated', missionId, participant });
  }
}

/**
 * Saves a batch of the searcher's own GPS points (UC-S01). A point already saved (same participation and recording
 * time) is left as it was, so an upload repeated after a lost connection adds nothing. The newest point becomes the
 * participation's last position, unless a newer one is already there or it is dated in the future. A searcher whose activity ended sends nothing.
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

    const inserted = await tx
      .insert(trackPoints)
      .values(
        body.points.map((p) => ({
          participationId: participation.id,
          position: { type: 'Point' as const, coordinates: p.position },
          recordedAt: new Date(p.recordedAt),
          accuracy: p.accuracy,
          context: p.context,
        })),
      )
      .onConflictDoNothing({ target: [trackPoints.participationId, trackPoints.recordedAt] })
      .returning({ recordedAt: trackPoints.recordedAt });

    const coverage = await refreshCoverageOfPoints(tx, {
      participationId: participation.id,
      recordedAt: inserted.map((row) => row.recordedAt),
    });
    const savedAt = new Set(inserted.map((row) => row.recordedAt.getTime()));
    const seen = new Set<number>();
    const storedPoints = body.points
      .filter((p) => {
        const at = Date.parse(p.recordedAt);
        if (!savedAt.has(at) || seen.has(at)) return false;
        seen.add(at);
        return true;
      })
      .map((p) => ({
        position: p.position,
        recordedAt: new Date(p.recordedAt).toISOString(),
        accuracy: p.accuracy,
        context: p.context,
      }))
      .sort((a, b) => Date.parse(a.recordedAt) - Date.parse(b.recordedAt));

    const latest = Date.now() + CLOCK_SKEW_MS;
    const current = body.points.filter((p) => Date.parse(p.recordedAt) <= latest);
    if (current.length === 0) {
      return {
        participantId: participation.id,
        stored: inserted.length,
        duplicates: body.points.length - inserted.length,
        storedPoints,
        moved: null,
        gpsBack: false,
        coverage,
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
      coverage,
      participantId: participation.id,
      stored: inserted.length,
      duplicates: body.points.length - inserted.length,
      storedPoints,
      moved: updated ? { position: newest.position, positionAt: newestAt.toISOString() } : null,
    };
  });
  await publishTrack(deps, { missionId, searcherId }, result);
  return { stored: result.stored, duplicates: result.duplicates };
}

/**
 * The searcher's route, oldest point first (UC-C10). Whatever the participation's or the mission's status, the points
 * already collected stay readable (decision 70). 404 when the participation is not in this mission.
 * shortcut: not paginated or sampled; the spec sets no sampling rate or route size yet.
 */
export async function getTrack(
  db: Db,
  { missionId, participantId }: { missionId: string; participantId: string },
): Promise<ParticipantTrack> {
  const [participation] = await db
    .select({ id: participations.id })
    .from(participations)
    .where(and(eq(participations.id, participantId), eq(participations.missionId, missionId)));
  if (!participation) throw notFound('Searcher');
  const rows = await db
    .select({
      position: asGeoJson(trackPoints.position),
      recordedAt: trackPoints.recordedAt,
      accuracy: trackPoints.accuracy,
      context: trackPoints.context,
    })
    .from(trackPoints)
    .where(eq(trackPoints.participationId, participation.id))
    .orderBy(asc(trackPoints.recordedAt));
  return {
    participantId: participation.id,
    points: rows.map((row) => ({
      position: PointGeometry.parse(JSON.parse(row.position)).coordinates,
      recordedAt: row.recordedAt.toISOString(),
      accuracy: row.accuracy,
      context: row.context,
    })),
  };
}
