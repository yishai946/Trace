import type { AssignmentPlan } from '@trace/domain';
import type { MissionPolygon, Participant } from '@trace/schemas';
import { useState } from 'react';
import { usePolygonTerrain, useProbability, useSosList } from '../missionQueries';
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
  const mapVersion = useProbability(missionId).data?.map?.version;
  const terrain = usePolygonTerrain(missionId, polygons, true, mapVersion);
  const priorities = usePolygonPriorities(missionId, polygons);
  const sos = useSosList(missionId).data;
  const [plan, setPlan] = useState<AssignmentPlan | null>(null);
  return {
    plan,
    ready: !!polygons && !!participants && !!sos && !terrain.isLoading,
    open(selected: ReadonlySet<string>) {
      if (!polygons || !participants || !sos) return;
      const activeSos = new Set(sos.filter((s) => s.status === 'active').map((s) => s.sender.participantId));
      const sources = { selected, participants, polygons, terrain: terrain.data, priorities, activeSos };
      setPlan(planAssignment({ ...sources, now: new Date() }));
    },
    close: () => setPlan(null),
  };
}
