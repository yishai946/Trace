import type { MissionStatus, MissionStopReason } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import { and, asc, eq, inArray, ne } from 'drizzle-orm';
import type { Actor } from '../../auth/auth.plugin';
import { missions, participations, searchers, sosAlerts } from '../../db/schema';
import { missionEnded, searchersInField, sosActive } from '../../errors';
import { lockMission } from '../lockMission';
import { findParticipant } from '../participants/participants.read';
import type { ServiceDeps } from '../serviceDeps';
import { locatedOn } from '../probability/probability.located';
import { releaseTerrainOfMission } from '../terrain/terrain.mission';
import { recordEvent } from '../timeline/timeline.service';
import { getMission } from './missions.read';

/** The open task statuses: the ones "the search ends" finishes. */
const OPEN_TASKS = ['ready', 'searching', 'paused'] as const;

type EndSpec = {
  missionId: string;
  commander: Extract<Actor, { role: 'commander' }>;
  /** The new status and the columns that say how the mission ended. */
  set: Partial<typeof missions.$inferInsert> & { status: Extract<MissionStatus, 'ended_located' | 'ended_stopped'> };
  outcome: 'located' | 'stopped';
  /** For the Timeline, when the search was stopped. */
  reason?: MissionStopReason;
  allowed: (status: MissionStatus) => boolean;
};

/**
 * The end of a mission, shared by "the missing person was located" (UC-C16) and "the search was stopped" (UC-C17):
 * the mission row is locked, the status and how it ended are saved, every open task finishes and the Timeline records
 * it. The end is refused while any searcher has not ended their activity (#391), so nobody is left in the field and
 * no SOS can arrive after it. It is also refused while an SOS is still active (#800). Searchers, assignments and routes stay for the history.
 */
export async function endMission(deps: ServiceDeps, spec: EndSpec): Promise<Mission> {
  const { db, realtime } = deps;
  const { missionId, commander, set, outcome, reason, allowed } = spec;
  const result = await db.transaction(async (tx) => {
    await lockMission(tx, missionId, { allowed, refusal: () => missionEnded('The mission has already ended') });
    // An SOS may outlive its sender's activity: the mission stays open until someone closes it (#800).
    const openSos = await tx
      .select({ callsign: participations.callsign, name: searchers.name })
      .from(sosAlerts)
      .innerJoin(participations, eq(participations.id, sosAlerts.participationId))
      .innerJoin(searchers, eq(searchers.id, participations.searcherId))
      .where(and(eq(sosAlerts.missionId, missionId), eq(sosAlerts.status, 'active')))
      .orderBy(asc(participations.callsign));
    if (openSos.length > 0) throw sosActive(openSos);
    const stillInField = await tx
      .select({ callsign: participations.callsign, name: searchers.name })
      .from(participations)
      .innerJoin(searchers, eq(searchers.id, participations.searcherId))
      .where(and(eq(participations.missionId, missionId), ne(participations.status, 'ended')))
      .orderBy(asc(participations.callsign));
    if (stillInField.length > 0) throw searchersInField(stillInField);
    const endedAt = new Date();
    await tx
      .update(missions)
      .set({ ...set, endedAt, updatedAt: endedAt })
      .where(eq(missions.id, missionId));
    const finished = await tx
      .update(participations)
      .set({ taskStatus: 'finished' })
      .where(and(eq(participations.missionId, missionId), inArray(participations.taskStatus, [...OPEN_TASKS])))
      .returning({ id: participations.id });
    const [row] = await tx.select({ name: missions.name }).from(missions).where(eq(missions.id, missionId));
    // Where the missing person stood on the last map, to compare the forecast with the find later (#599, #602).
    const located = set.locatedPosition ? await locatedOn(tx, missionId, set.locatedPosition) : null;
    const event = await recordEvent(tx, {
      missionId,
      actor: commander,
      type: 'mission.ended',
      subject: { kind: 'mission', id: missionId, label: row?.name ?? null },
      details: { outcome, ...(reason ? { reason } : {}), ...(located ? { located } : {}) },
      occurredAt: endedAt,
    });
    return { finishedIds: finished.map((participation) => participation.id), event };
  });

  const mission = await getMission(db, missionId);
  realtime.publish({ type: 'mission.updated', missionId, mission });
  for (const id of result.finishedIds) {
    const participant = await findParticipant(deps, missionId, id);
    if (participant) realtime.publish({ type: 'participant.updated', missionId, participant });
  }
  realtime.publish({ type: 'timeline.recorded', missionId, event: result.event });
  // The terrain loaded for this mission goes unless another active mission needs it (#855).
  await releaseTerrainOfMission(deps, missionId);
  return mission;
}
