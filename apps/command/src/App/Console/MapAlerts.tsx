import { canEndMissionLocated, canResumeMission } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import { FloatingAlerts } from '../../mission/FloatingAlerts';
import { alertsUnknownSos } from '../../mission/missionQueries';
import type { ArrivalFeed } from '../../mission/SecondaryAlerts';
import { missionWarnings } from './missionWarnings';
import type { ConsoleNav } from './useConsoleNav';
import type { MissionData } from './useMissionData';

/** The alerts that float over the desktop map of the open mission. */
export function MapAlerts({
  mission,
  data,
  nav,
  arrivals,
}: {
  mission: Mission;
  data: MissionData;
  nav: ConsoleNav;
  arrivals: ArrivalFeed;
}) {
  return (
    <FloatingAlerts
      reports={data.reports.data ?? []}
      sos={data.sos.data ?? []}
      sosFailed={alertsUnknownSos(data.sos)}
      onRetrySos={() => void data.sos.refetch()}
      warnings={missionWarnings(mission, data)}
      onOpenSearcher={nav.openSearcher}
      onOpenReport={nav.openReport}
      onFinish={canEndMissionLocated(mission.status) ? nav.openControl : undefined}
      onOpenSos={nav.openSos}
      arrivals={arrivals}
      status={mission.status}
      onResume={canResumeMission(mission.status) ? nav.openControl : undefined}
      activeInBar
    />
  );
}
