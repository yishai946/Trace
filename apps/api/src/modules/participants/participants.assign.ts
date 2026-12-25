import { isMissionEnded } from '@trace/domain';
import type { Participant } from '@trace/schemas';
import { and, eq, isNull } from 'drizzle-orm';
import { assignments, missions, participations, polygons } from '../../db/schema';
import { AppError, notFound, missionEnded, participationEnded } from '../../errors';
import { listPolygons } from '../polygons/polygons.service';
import type { ServiceDeps } from '../serviceDeps';
import { recordEvent, type EventActor } from '../timeline/timeline.service';
import { assertMovable } from './participants.movable';
import { findParticipant } from './participants.read';
import { recordParticipantEvent } from './participants.timeline';
import { markScanRoutesStale, publishStaleRoutes } from '../scanRoutes/scanRoutes.stale';

/**
 * Assigns a searcher to a polygon, or moves them to another one (UC-C09). Only the commander assigns (decision 7).
 * The searcher has one polygon and one search task at most (decision 40): a move ends the open assignment, which
 * stays in the history (decision 53), and starts a new task at Ready, so travelling between areas is not searching
 * and the searcher presses Start Search again (decision 28). An unassigned polygon becomes active. The participation
 * row is locked, so two assignments at once cannot both win. An assigned searcher who is offline, out of reach
 * mid-search, is not moved (decision 86, #791); one still waiting for a polygon can get a first one.
 */
export async function assignParticipant(
  { db, realtime }: ServiceDeps,
  input: { missionId: string; participantId: string; polygonId: string; commanderId: string },
): Promise<Participant> {
  const connected = await realtime.connectedSearcherIds(input.missionId);
  // What the assignment changed: the polygon that became active with its first searcher, to send to the mission, and
  // the Timeline events (the assignment, and a Completed polygon coming back).
  const result = await db.transaction(async (tx) => {
    // Shared lock: polygon deletes and boundary changes lock the mission for update, so they wait for this assignment
    // (and it for them); assignments in parallel do not block one another.
    const [mission] = await tx
      .select({ status: missions.status })
      .from(missions)
      .where(eq(missions.id, input.missionId))
      .for('share');
    if (!mission) throw notFound('Mission');
    if (isMissionEnded(mission.status)) throw missionEnded('An ended mission is read-only');

    const [participation] = await tx
      .select({
        id: participations.id,
        searcherId: participations.searcherId,
        callsign: participations.callsign,
        status: participations.status,
        polygonId: participations.polygonId,
        taskStatus: participations.taskStatus,
        positionAt: participations.lastPositionAt,
        batteryMeasuredAt: participations.batteryMeasuredAt,
      })
      .from(participations)
      .where(and(eq(participations.id, input.participantId), eq(participations.missionId, input.missionId)))
      .for('update');
    if (!participation) throw notFound('Searcher');
    if (participation.status === 'ended') {
      throw participationEnded("The searcher's activity in this mission has ended");
    }

    const [polygon] = await tx
      .select({ id: polygons.id, name: polygons.name, status: polygons.status })
      .from(polygons)
      .where(
        and(eq(polygons.id, input.polygonId), eq(polygons.missionId, input.missionId), isNull(polygons.deletedAt)),
      );
    if (!polygon) throw new AppError(404, 'POLYGON_NOT_FOUND', 'The polygon is not on the mission map');
    if (participation.status === 'assigned' && participation.polygonId === polygon.id) {
      return { polygonId: null, events: [], staleRoutes: [] };
    }
    if (participation.status === 'assigned') await assertMovable(tx, participation, connected);

    const previous = participation.polygonId
      ? (await tx.select({ name: polygons.name }).from(polygons).where(eq(polygons.id, participation.polygonId)))[0]
      : undefined;
    const now = new Date();
    await tx
      .update(assignments)
      .set({ endedAt: now })
      .where(and(eq(assignments.participationId, participation.id), isNull(assignments.endedAt)));
    await tx.insert(assignments).values({
      participationId: participation.id,
      polygonId: polygon.id,
      assignedBy: input.commanderId,
      assignedAt: now,
    });
    await tx
      .update(participations)
      .set({ status: 'assigned', polygonId: polygon.id, taskStatus: 'ready' })
      .where(eq(participations.id, participation.id));
    // The scan routes of both polygons were cut for the searchers they had (#605).
    const staleRoutes = await markScanRoutesStale(tx, [participation.polygonId, polygon.id]);
    const actor: EventActor = { role: 'commander', userId: input.commanderId };
    const events = [
      await recordParticipantEvent(tx, {
        missionId: input.missionId,
        participationId: participation.id,
        actor,
        type: 'participant.assigned',
        details: { polygonId: polygon.id, polygonName: polygon.name, previousPolygonName: previous?.name ?? null },
      }),
    ];
    // Assigning to a Completed polygon brings it back to Active (decision 57); an Active one stays as it is.
    if (polygon.status === 'active') return { polygonId: null, events, staleRoutes };
    // Concurrent assignments both read Completed: only the update that changes it records the return.
    const [reactivated] = await tx
      .update(polygons)
      .set({ status: 'active' })
      .where(and(eq(polygons.id, polygon.id), eq(polygons.status, 'completed')))
      .returning({ id: polygons.id });
    if (!reactivated) {
      await tx.update(polygons).set({ status: 'active' }).where(eq(polygons.id, polygon.id));
      return { polygonId: polygon.id, events, staleRoutes };
    }
    const event = await recordEvent(tx, {
      missionId: input.missionId,
      actor,
      type: 'polygon.reactivated',
      subject: { kind: 'polygon', id: polygon.id, label: polygon.name },
      details: {},
    });
    return { polygonId: polygon.id, events: [...events, event], staleRoutes };
  });

  const participant = await findParticipant({ db, realtime }, input.missionId, input.participantId);
  if (!participant) throw notFound('Searcher');
  realtime.publish({ type: 'participant.updated', missionId: input.missionId, participant });
  const polygon = result.polygonId && (await listPolygons(db, input.missionId)).find((p) => p.id === result.polygonId);
  if (polygon) realtime.publish({ type: 'polygon.saved', missionId: input.missionId, polygon });
  for (const event of result.events) realtime.publish({ type: 'timeline.recorded', missionId: input.missionId, event });
  // The other searchers of both polygons: their routes were cut for the searchers the polygon had (#688).
  publishStaleRoutes(realtime, {
    missionId: input.missionId,
    staleRoutes: result.staleRoutes,
    causedBy: participant.searcherId,
  });
  return participant;
}
