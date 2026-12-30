import type { MissionStatus, TaskStatus } from '@trace/domain';
import type { OwnParticipation, TimelineEvent } from '@trace/schemas';
import { and, eq } from 'drizzle-orm';
import type { Tx } from '../../db';
import { missions, participations, polygons } from '../../db/schema';
import { notFound, type AppError } from '../../errors';
import { announcePolygons, polygonsNamed } from '../polygons/polygons.publish';
import type { ServiceDeps } from '../serviceDeps';
import { recordEvent } from '../timeline/timeline.service';
import { alongside } from '../alongside';
import { findParticipant, ownColumns } from './participants.read';

export interface TaskMoveInput {
  missionId: string;
  searcherId: string;
  /** The task status the move leads to. A task already there is returned as it is, without announcing anything. */
  target: TaskStatus;
  /** The Timeline event this move records when it happens (UC-C19); `search.started` only from Ready. */
  record?: 'search.started' | 'search.finished';
  /** The domain's verdict on the current state: an error to throw, or null to accept the move. */
  refuse: (state: {
    missionStatus: MissionStatus;
    participationStatus: OwnParticipation['status'];
    taskStatus: OwnParticipation['taskStatus'];
  }) => AppError | null;
}

async function recordSearchEvent(
  tx: Tx,
  input: {
    missionId: string;
    searcherId: string;
    participation: Pick<OwnParticipation, 'polygonId'>;
    type: 'search.started' | 'search.finished';
  },
): Promise<TimelineEvent | null> {
  const { polygonId } = input.participation;
  if (!polygonId) return null;
  const [polygon] = await tx.select({ name: polygons.name }).from(polygons).where(eq(polygons.id, polygonId));
  return recordEvent(tx, {
    missionId: input.missionId,
    actor: { role: 'searcher', searcherId: input.searcherId },
    type: input.type,
    subject: { kind: 'polygon', id: polygonId, label: polygon?.name ?? null },
    details: {},
  });
}

/**
 * Moves the searcher's search task to `target` (Start Search, Pause, Resume) and tells the commander. The participation
 * row is locked (and the mission row shared), so a double tap and a move to another polygon cannot interleave. Sending the same move again after
 * the answer was lost changes nothing and announces nothing.
 */
export async function moveTask(
  { db, realtime }: ServiceDeps,
  { missionId, searcherId, target, refuse, record }: TaskMoveInput,
): Promise<OwnParticipation> {
  const result = await db.transaction(async (tx) => {
    // A shared lock on the mission row first (the order a mission Pause or ending takes too), so a move waits for one
    // that is committing and then reads the new mission status, instead of starting a search in a paused mission.
    await tx.select({ id: missions.id }).from(missions).where(eq(missions.id, missionId)).for('share');
    const [participation] = await tx
      .select({ ...ownColumns, missionStatus: missions.status })
      .from(participations)
      .innerJoin(missions, eq(missions.id, participations.missionId))
      .where(and(eq(participations.missionId, missionId), eq(participations.searcherId, searcherId)))
      .for('update', { of: participations });
    if (!participation) throw notFound('Mission');
    const { missionStatus, ...own } = participation;
    const unchanged = own.status === 'assigned' && own.taskStatus === target && missionStatus === 'active';
    if (unchanged) return { own, moved: false, event: null };
    const refusal = refuse({ missionStatus, participationStatus: own.status, taskStatus: own.taskStatus });
    if (refusal) throw refusal;
    await tx
      .update(participations)
      // A loss from an earlier search is old news: the phone reports its GPS afresh, and a new loss escalates anew.
      .set({ taskStatus: target, ...(target === 'searching' && { gpsUnavailableSince: null }) })
      .where(eq(participations.id, own.id));
    const event =
      record && (record === 'search.finished' || own.taskStatus === 'ready')
        ? await recordSearchEvent(tx, { missionId, searcherId, participation: own, type: record })
        : null;
    return { own: { ...own, taskStatus: target }, moved: true, event };
  });
  if (result.event) realtime.publish({ type: 'timeline.recorded', missionId, event: result.event });
  if (result.moved) {
    // Read together: the searcher waits for the answer, and each read is a trip to the database. A finished task no
    // longer counts among the polygon's searchers; Start, Pause and Resume leave the count as it was.
    const changed = alongside(polygonsNamed(db, missionId, target === 'finished' ? [result.own.polygonId] : []));
    const participant = await findParticipant({ db, realtime }, missionId, result.own.id);
    if (participant) realtime.publish({ type: 'participant.updated', missionId, participant });
    announcePolygons(realtime, missionId, await changed);
  }
  return result.own;
}
