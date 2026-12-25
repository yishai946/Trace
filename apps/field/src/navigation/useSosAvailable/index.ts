import { isMissionEnded } from '@trace/domain';
import { useMission } from '../../mission/queries';
import { useSession } from '../../state/session';

/** SOS can be sent only while the mission and the searcher's own activity are still going (#391). */
export function sosAvailableFor({ missionEnded, activityEnded }: { missionEnded: boolean; activityEnded: boolean }) {
  return !missionEnded && !activityEnded;
}

export function useSosAvailable(): boolean {
  const mission = useMission().data;
  const activityEnded = useSession((s) => s.participation?.status === 'ended');
  return sosAvailableFor({ missionEnded: mission ? isMissionEnded(mission.status) : false, activityEnded });
}
