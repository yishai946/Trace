import type { AssignmentPlan } from '@trace/domain';
import type { MissionPolygon, Participant } from '@trace/schemas';
import { useState } from 'react';
import { usePolygonTerrain, useMoves, useProbability, useSosList } from '../missionQueries';
import { usePolygonPriorities } from '../polygonPriority';
import { planAssignment } from '.';

/**
 * The plan for a selection, made when it is asked for and then held still: the commander reads and edits it while
 * positions keep arriving. `ready` waits for the SOS list, so nobody with an SOS is planned for unknowingly.
 */
export function useSmartAssignment(
  missionId: string | undefined,
  polygons: readonly MissionPolygon[] | undefined,
  participants: readonly Participant[] | undefined,
) {
  const probability = useProbability(missionId);
  const mapVersion = probability.data?.map?.version;
  const terrain = usePolygonTerrain(missionId, polygons, true, mapVersion);
  const priorities = usePolygonPriorities(missionId, polygons);
  const sos = useSosList(missionId).data;
  const moves = useMoves(missionId ?? '').data?.moves;
  const [plan, setPlan] = useState<AssignmentPlan | null>(null);
  return {
    plan,
    // A failed terrain or probability load does not block: the plan says what it was made without.
    ready: !!polygons && !!participants && !!sos && !!moves && !terrain.isLoading && !probability.isLoading,
    open(selected: ReadonlySet<string>) {
      if (!polygons || !participants || !sos || !moves) return;
      const activeSos = new Set(sos.filter((s) => s.status === 'active').map((s) => s.sender.participantId));
      const pending = moves.filter((move) => move.status === 'pending');
      const pendingMoves = new Map(pending.map((move) => [move.participantId, move.toPolygonId]));
      const sources = { selected, participants, polygons, terrain: terrain.data, priorities, activeSos, pendingMoves };
      setPlan(planAssignment({ ...sources, now: new Date() }));
    },
    close: () => setPlan(null),
  };
}
