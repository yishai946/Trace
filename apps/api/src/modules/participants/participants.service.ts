import { acceptsTrackPoints, canJoinMission, crossedIntoLowBattery, nextCallsign } from '@trace/domain';
import type { Mission, OwnParticipation, Participant, TimelineEvent } from '@trace/schemas';
import { and, eq, isNull } from 'drizzle-orm';
import { assignments, missions, participations, searchers } from '../../db/schema';
import { AppError, notFound, participationEnded } from '../../errors';
import { alongside } from '../alongside';
import { getMission } from '../missions/missions.read';
import { recordEvent } from '../timeline/timeline.service';
import { scheduleGpsLossEscalation } from '../gpsLoss';
import { lowBatteryPush } from './participants.lowBattery';
import { removedPush } from './participants.removalPush';
import { cancelPendingMoves } from '../moves/moves.cancel';
import { assertNoActiveSos } from './participants.activeSos';
import { announcePolygons, polygonsNamed } from '../polygons/polygons.publish';
import type { ServiceDeps } from '../serviceDeps';
import { CLOCK_SKEW_MS } from '../tracking/tracking.service';
import { findParticipant, ownColumns } from './participants.read';
import { markScanRoutesStale, publishStaleRoutes } from '../scanRoutes/scanRoutes.stale';
import { recordParticipantEvent } from './participants.timeline';
import type { EventActor } from '../timeline/timeline.service';

interface JoinResult {
  missionId: string;
  participation: OwnParticipation;
  /** True when the searcher became Available now: a new participation, or one that had ended. */
  joined: boolean;
  event: TimelineEvent | null;
}

/**
 * Adds the searcher to the mission of a join code as Available, with the lowest free callsign (UC-F02). A searcher
 * taking part in the mission gets the same participation back (decision 69), whatever the mission's status. A new
 * searcher, or one whose participation ended, joins only an active mission (decision 82); the ended participation
 * returns to Available with its callsign (State and Rules §2), never a second one. The mission row is locked, so two
 * joins never take one callsign and a mission being paused or ended cannot be joined meanwhile.
 */
export async function joinMission(
  { db, realtime }: ServiceDeps,
  searcherId: string,
  code: string,
): Promise<{ joined: boolean; mission: Mission; participation: OwnParticipation }> {
  const result: JoinResult = await db.transaction(async (tx) => {
    const [mission] = await tx
      .select({ id: missions.id, status: missions.status })
      .from(missions)
      .where(eq(missions.joinCode, code))
      .for('update');
    if (!mission) throw notFound('Mission');

    const [existing] = await tx
      .select(ownColumns)
      .from(participations)
      .where(and(eq(participations.missionId, mission.id), eq(participations.searcherId, searcherId)));
    if (existing && existing.status !== 'ended') {
      return { missionId: mission.id, participation: existing, joined: false, event: null };
    }

    if (!canJoinMission(mission.status)) {
      throw new AppError(409, 'MISSION_NOT_ACTIVE', 'Only an active mission can be joined');
    }
    if (existing) {
      const [rejoined] = await tx
        .update(participations)
        .set({
          status: 'available',
          polygonId: null,
          taskStatus: null,
          // What the phone reported belongs to the activity that ended: this one starts without it.
          gpsUnavailableSince: null,
          batteryLevel: null,
          batteryMeasuredAt: null,
        })
        .where(eq(participations.id, existing.id))
        .returning(ownColumns);
      if (!rejoined) throw new Error('Participation update returned no row');
      const event = await recordParticipantEvent(tx, {
        missionId: mission.id,
        participationId: rejoined.id,
        actor: { role: 'searcher', searcherId },
        type: 'participant.joined',
        details: { rejoined: true },
      });
      return { missionId: mission.id, participation: rejoined, joined: true, event };
    }
    const taken = await tx
      .select({ callsign: participations.callsign })
      .from(participations)
      .where(eq(participations.missionId, mission.id));
    const callsign = nextCallsign(taken.map((row) => row.callsign));
    if (callsign === null) throw new AppError(409, 'MISSION_FULL', 'The mission has no free callsign');

    const [participation] = await tx
      .insert(participations)
      .values({ missionId: mission.id, searcherId, callsign })
      .returning(ownColumns);
    if (!participation) throw new Error('Participation insert returned no row');
    const event = await recordParticipantEvent(tx, {
      missionId: mission.id,
      participationId: participation.id,
      actor: { role: 'searcher', searcherId },
      type: 'participant.joined',
      details: { rejoined: false },
    });
    return { missionId: mission.id, participation, joined: true, event };
  });
  const { missionId, participation, joined } = result;
  if (result.event) realtime.publish({ type: 'timeline.recorded', missionId, event: result.event });
  const mission = alongside(getMission(db, missionId));
  if (joined) {
    const participant = await findParticipant({ db, realtime }, missionId, participation.id);
    if (participant) realtime.publish({ type: 'participant.joined', missionId, participant });
  }
  return { joined, mission: await mission, participation };
}

/**
 * Ends a searcher's participation (UC-C18): Activity Ended. An active task and the open assignment end with it; the
 * route, reports and Coverage already collected stay (decision 70). Ending twice changes nothing. The searcher may
 * join the active mission again later and return as Available with the same participation. The commander cannot end it
 * while the searcher's SOS is active (409 SOS_ACTIVE).
 */
export async function endParticipation(
  { db, realtime, push }: ServiceDeps,
  input: { missionId: string; participantId: string; actor: EventActor },
): Promise<Participant> {
  const ended = await db.transaction(async (tx) => {
    const [participation] = await tx
      .select({ id: participations.id, status: participations.status, polygonId: participations.polygonId })
      .from(participations)
      .where(and(eq(participations.id, input.participantId), eq(participations.missionId, input.missionId)))
      .for('update');
    if (!participation) throw notFound('Searcher');
    if (participation.status === 'ended') return null;
    // Removing them stops their safety tracking: the commander closes the SOS first. Leaving by themselves stays open.
    if (input.actor.role === 'commander') await assertNoActiveSos(tx, participation.id);
    await tx
      .update(assignments)
      .set({ endedAt: new Date() })
      .where(and(eq(assignments.participationId, participation.id), isNull(assignments.endedAt)));
    await tx
      .update(participations)
      .set({ status: 'ended', polygonId: null, taskStatus: null })
      .where(eq(participations.id, participation.id));
    // A move they were asked for ends with them.
    await cancelPendingMoves(tx, { missionId: input.missionId, participationId: participation.id, notifiedBy: null });
    // The other searchers' routes were cut with this searcher in the polygon (#688).
    const staleRoutes = await markScanRoutesStale(tx, [participation.polygonId]);
    const recorded = await recordParticipantEvent(tx, {
      missionId: input.missionId,
      participationId: participation.id,
      actor: input.actor,
      type: 'participant.ended',
      details: {},
    });
    return { event: recorded, staleRoutes, polygonId: participation.polygonId };
  });
  const event = ended?.event;
  // Read together: the searcher who finishes waits for the answer, and each read is a trip to the database.
  const changed = alongside(polygonsNamed(db, input.missionId, event ? [ended.polygonId] : []));
  const participant = await findParticipant({ db, realtime }, input.missionId, input.participantId);
  if (!participant) throw notFound('Searcher');
  if (event) {
    realtime.publish({ type: 'participant.updated', missionId: input.missionId, participant });
    announcePolygons(realtime, input.missionId, await changed);
    realtime.publish({ type: 'timeline.recorded', missionId: input.missionId, event });
    publishStaleRoutes(realtime, {
      missionId: input.missionId,
      staleRoutes: ended.staleRoutes,
      causedBy: participant.searcherId,
    });
    if (input.actor.role === 'commander') {
      void push.notifySearchers({
        missionId: input.missionId,
        searcherIds: [participant.searcherId],
        includeEnded: true,
        message: removedPush(),
      });
    }
  }
  return participant;
}

/**
 * Records whether the searcher's phone has GPS (UC-S01, decision 42). Losing it keeps the first moment it was lost, so
 * the commander sees for how long; getting it back clears it. The mission hears of it only when the state changed.
 * 409 once the searcher's activity ended.
 */
export async function setGpsStatus(
  deps: ServiceDeps,
  input: { missionId: string; searcherId: string; available: boolean },
): Promise<void> {
  const { db, realtime } = deps;
  const [participation] = await db
    .select({ id: participations.id, status: participations.status, since: participations.gpsUnavailableSince })
    .from(participations)
    .where(and(eq(participations.missionId, input.missionId), eq(participations.searcherId, input.searcherId)));
  if (!participation) throw notFound('Mission');
  if (!acceptsTrackPoints(participation.status)) throw participationEnded();
  if (input.available === (participation.since === null)) return;
  const since = input.available ? null : new Date();
  await db.update(participations).set({ gpsUnavailableSince: since }).where(eq(participations.id, participation.id));
  if (since) {
    try {
      await scheduleGpsLossEscalation(deps, { participationId: participation.id, since: since.toISOString() });
    } catch (err) {
      // A loss that was never queued would never escalate: undo it, so the searcher's next report starts it again.
      await db.update(participations).set({ gpsUnavailableSince: null }).where(eq(participations.id, participation.id));
      throw err;
    }
  }
  const participant = await findParticipant({ db, realtime }, input.missionId, participation.id);
  if (participant) realtime.publish({ type: 'participant.updated', missionId: input.missionId, participant });
}

/**
 * Records the phone's battery (UC-C10, decision 13). The newest reading wins, whatever order uploads arrive in; one
 * dated past the clock-skew tolerance is ignored, like a track point. The mission hears of it only when the stored
 * reading changed. A reading that falls below the low-battery threshold also records an alert on the Timeline for the
 * commander and pushes the searcher (UC-S04, decision 45). 409 once the searcher's activity ended.
 */
export async function setBattery(
  { db, realtime, push }: ServiceDeps,
  input: { missionId: string; searcherId: string; level: number; measuredAt: string },
): Promise<void> {
  const measuredAt = new Date(input.measuredAt);
  const saved = await db.transaction(async (tx) => {
    const [participation] = await tx
      .select({
        id: participations.id,
        status: participations.status,
        callsign: participations.callsign,
        name: searchers.name,
        level: participations.batteryLevel,
        measuredAt: participations.batteryMeasuredAt,
      })
      .from(participations)
      .innerJoin(searchers, eq(searchers.id, participations.searcherId))
      .where(and(eq(participations.missionId, input.missionId), eq(participations.searcherId, input.searcherId)))
      .for('update', { of: participations });
    if (!participation) throw notFound('Mission');
    if (!acceptsTrackPoints(participation.status)) {
      throw participationEnded();
    }
    if (measuredAt.getTime() > Date.now() + CLOCK_SKEW_MS) return null;
    if (participation.measuredAt && participation.measuredAt.getTime() >= measuredAt.getTime()) return null;
    await tx
      .update(participations)
      .set({ batteryLevel: input.level, batteryMeasuredAt: measuredAt })
      .where(eq(participations.id, participation.id));
    let alert: TimelineEvent | null = null;
    if (crossedIntoLowBattery(participation.level, input.level)) {
      alert = await recordEvent(tx, {
        missionId: input.missionId,
        actor: 'system',
        type: 'battery.low',
        subject: {
          kind: 'participant',
          id: participation.id,
          label: participation.name,
          callsign: participation.callsign,
        },
        details: { level: input.level },
      });
    }
    return { participationId: participation.id, alert };
  });
  if (!saved) return;
  const participant = await findParticipant({ db, realtime }, input.missionId, saved.participationId);
  if (participant) realtime.publish({ type: 'participant.updated', missionId: input.missionId, participant });
  if (saved.alert) {
    realtime.publish({ type: 'timeline.recorded', missionId: input.missionId, event: saved.alert });
    void push.notifySearchers({
      missionId: input.missionId,
      searcherIds: [input.searcherId],
      message: lowBatteryPush(),
    });
  }
}
