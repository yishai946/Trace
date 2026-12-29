import { isActiveInPolygon, type SearcherFit } from '@trace/domain';
import type { MissionPolygon, Participant } from '@trace/schemas';
import type { AssignmentAdvice } from '../../../mission/assignmentAdvice';
import { isUnmovable } from '../../../mission/participantStatus';

export interface AssignOption {
  participant: Participant;
  /** The area they would be moved from, or null for a waiting searcher. */
  from: string | null;
  fit: SearcherFit | null;
  /** An assigned searcher who is offline cannot be moved (decision 86). */
  unreachable: boolean;
}

/**
 * Who may be assigned to an area (UC-C09), by the same rules as the searchers page: everyone still in the mission who is
 * not already in it. Waiting searchers come first, those who suit the area best at the top (UC-C26), then the others.
 */
export function assignOptions(
  polygonId: string,
  participants: readonly Participant[],
  polygons: readonly Pick<MissionPolygon, 'id' | 'name'>[],
  advice?: AssignmentAdvice,
): AssignOption[] {
  return participants
    .filter((p) => p.status !== 'ended' && !isActiveInPolygon(p, polygonId))
    .map((participant) => {
      const assigned = participant.status === 'assigned';
      return {
        participant,
        from: assigned ? (polygons.find((p) => p.id === participant.polygonId)?.name ?? null) : null,
        fit: advice?.fitOf(participant, polygonId) ?? null,
        unreachable: isUnmovable(participant),
      };
    })
    .sort(
      (a, b) =>
        Number(a.participant.status === 'assigned') - Number(b.participant.status === 'assigned') ||
        (b.fit?.score ?? 0) - (a.fit?.score ?? 0) ||
        a.participant.callsign - b.participant.callsign,
    );
}
