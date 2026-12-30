import { steepnessOf } from '@trace/domain';
import type { MissionPolygon, Participant, PolygonTerrain, Sos } from '@trace/schemas';
import { moveBlock } from '../moveView';

/** The most lines one approval may send (`RequestMovesBody`). */
export const MAX_MOVES = 100;

/**
 * Why a line can no longer be sent, when the mission changed under the proposal: the searcher cannot be moved now, was
 * moved since, or the chosen area is closed. Null while it can.
 */
export function staleReason({
  participant,
  plannedFrom,
  areaId,
  areas,
  sos,
}: {
  participant: Participant;
  /** Their area when the proposal was made. */
  plannedFrom: string | null;
  areaId: string;
  areas: readonly MissionPolygon[];
  sos: readonly Sos[];
}): string | null {
  if (participant.status === 'ended') return 'סיים פעילות';
  const block = moveBlock(participant, sos);
  if (block && (participant.polygonId || block !== 'לא מקוון')) return block;
  if (participant.polygonId !== plannedFrom) return 'שובץ מחדש מאז ההצעה';
  return areas.some((area) => area.id === areaId) ? null : 'האזור נסגר';
}

const isExperienced = (p: Participant) => !!p.fieldProfile?.experience && p.fieldProfile.experience !== 'none';

/**
 * The searchers the choices would leave inexperienced and alone on steep ground, after the commander edited the
 * proposal too: everyone's area after the approval is counted.
 */
export function aloneOnSteep(
  participants: readonly Participant[],
  choices: ReadonlyMap<string, string>,
  terrain: readonly PolygonTerrain[] | undefined,
): Set<string> {
  const after = participants
    .filter((p) => p.status !== 'ended')
    .map((p) => ({ person: p, areaId: choices.get(p.id) || p.polygonId }));
  const alone = after.filter(({ person, areaId }) => {
    const ground = terrain?.find((row) => row.polygonId === areaId);
    if (!areaId || isExperienced(person) || steepnessOf(ground?.slope ?? null) !== 'steep') return false;
    return after.filter((other) => other.areaId === areaId).length < 2;
  });
  return new Set(alone.map(({ person }) => person.id));
}
