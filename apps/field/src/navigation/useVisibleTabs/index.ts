import { isMissionEnded } from '@trace/domain';
import { useMission } from '../../mission/queries';
import { useSession } from '../../state/session';
import { tabs, type TabSpec } from '../routes';

/** The tabs without SOS once the mission or the searcher's activity has ended: no SOS can be sent then (#391). */
export function tabsFor({ sosAvailable }: { sosAvailable: boolean }): TabSpec[] {
  return sosAvailable ? tabs : tabs.filter((tab) => tab.name !== 'sos');
}

export function useVisibleTabs(): TabSpec[] {
  const mission = useMission().data;
  const activityEnded = useSession((s) => s.participation?.status === 'ended');
  const missionEnded = mission ? isMissionEnded(mission.status) : false;
  return tabsFor({ sosAvailable: !activityEnded && !missionEnded });
}
