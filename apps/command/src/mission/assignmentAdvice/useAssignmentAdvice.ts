import type { MissionPolygon, Participant } from '@trace/schemas';
import { useMemo } from 'react';
import { usePolygonTerrain, useProbability } from '../missionQueries';
import { usePolygonPriorities } from '../polygonPriority';
import { assignmentAdvice, type AssignmentAdvice } from '.';

/**
 * The assignment advice of a mission (UC-C26): the profiles of its searchers set against the steepness and cover of its
 * areas and the probability they hold. While the terrain or the probability map is missing, it works with what it has.
 */
export function useAssignmentAdvice(
  missionId: string | undefined,
  polygons: readonly MissionPolygon[] | undefined,
  participants: readonly Participant[] | undefined,
  enabled = true,
): AssignmentAdvice {
  const mapVersion = useProbability(missionId).data?.map?.version;
  const terrain = usePolygonTerrain(missionId, polygons, enabled, mapVersion).data;
  const priorities = usePolygonPriorities(missionId, polygons);
  return useMemo(
    () => assignmentAdvice({ polygons: polygons ?? [], participants: participants ?? [], terrain, priorities }),
    [polygons, participants, terrain, priorities],
  );
}
