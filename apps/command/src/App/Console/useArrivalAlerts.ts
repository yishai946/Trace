import type { Mission } from '@trace/schemas';
import type { MapFocus } from '../../map/MissionMap';
import { useArrivals } from '../../mission/arrivals/useArrivals';
import type { ArrivalFeed } from '../../mission/SecondaryAlerts';
import type { ConsoleNav } from './useConsoleNav';
import type { MissionData } from './useMissionData';

/**
 * What is new in the open mission (UC-C11, UC-C04): the banner and the numbers on the navigation. A report opens in
 * the Reports view, which is also what marks it seen; a sighting shows on the map, where the commander decides on it.
 */
export function useArrivalAlerts(
  mission: Mission | undefined,
  data: MissionData,
  nav: ConsoleNav,
  onFocus: (focus: MapFocus) => void,
): ArrivalFeed {
  const arrivals = useArrivals({
    missionId: mission?.id,
    reports: data.reports.data,
    sightings: data.sightings.data,
    viewingReports: nav.view === 'reports',
    viewingSightings: nav.view === 'sightings',
    viewingMap: nav.view === 'map',
  });
  return {
    banner: arrivals.banner,
    unseenReports: arrivals.unseenReports,
    unseenSightings: arrivals.unseenSightings,
    onDismiss: arrivals.dismiss,
    onOpen: (arrival) => {
      if (arrival.kind === 'report') return nav.openReport(arrival.id);
      arrivals.markSeen([arrival.id]);
      nav.openSighting(arrival.id);
      onFocus({ center: arrival.position });
    },
  };
}
