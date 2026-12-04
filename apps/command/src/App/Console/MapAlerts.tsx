import { canEndMissionLocated, canResumeMission, isMissionEnded } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import { FloatingAlerts } from '../../mission/FloatingAlerts';
import { safetyWarnings } from '../../mission/safetyWarnings';
import type { ArrivalFeed } from '../../mission/SecondaryAlerts';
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
      sosFailed={data.sos.isError}
      onRetrySos={() => void data.sos.refetch()}
      warnings={safetyWarnings({
        events: data.timeline.data ?? [],
        participants: data.participants.data ?? [],
        polygons: data.polygons.data ?? [],
        missionEnded: isMissionEnded(mission.status),
      })}
      onOpenSearcher={nav.setSelectedSearcherId}
      onOpenReport={nav.openReport}
      onFinish={canEndMissionLocated(mission.status) ? nav.openControl : undefined}
      onOpenSos={nav.openSos}
      arrivals={arrivals}
      status={mission.status}
      onResume={canResumeMission(mission.status) ? nav.openControl : undefined}
    />
  );
}
