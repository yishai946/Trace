import type { TimelineEvent } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import type { Tx } from '../../db';
import { participations, searchers } from '../../db/schema';
import { recordEvent, type EventActor } from '../timeline/timeline.service';

type ParticipantEvent =
  | { type: 'participant.joined'; details: { rejoined: boolean } }
  | { type: 'participant.ended'; details: Record<string, never> }
  | { type: 'participant.unassigned'; details: { polygonName: string } }
  | {
      type: 'participant.assigned';
      details: { polygonId: string; polygonName: string; previousPolygonName: string | null };
    };

/** Records what happened to a searcher's place in the mission (UC-C19). Call it inside the transaction of the change. */
export async function recordParticipantEvent(
  tx: Tx,
  input: { missionId: string; participationId: string; actor: EventActor } & ParticipantEvent,
): Promise<TimelineEvent> {
  const [who] = await tx
    .select({ callsign: participations.callsign, name: searchers.name })
    .from(participations)
    .innerJoin(searchers, eq(searchers.id, participations.searcherId))
    .where(eq(participations.id, input.participationId));
  if (!who) throw new Error('Timeline subject not found');
  const { participationId, ...event } = input;
  return recordEvent(tx, {
    ...event,
    subject: { kind: 'participant', id: participationId, label: who.name, callsign: who.callsign },
  });
}
