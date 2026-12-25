import { isMissionEnded } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import styles from '../App.module.css';
import { EndedSummary } from '../../mission/EndedSummary';
import { useAssignments, useProbability } from '../../mission/missionQueries';
import type { ConsoleNav } from './useConsoleNav';
import type { MissionData } from './useMissionData';

interface MissionSummaryProps {
  mission: Mission;
  data: MissionData;
  nav: ConsoleNav;
}

/** The ended mission's summary (Cd15) in the map's end-side slot, from the data the console already loaded. */
export function MissionSummary({ mission, data, nav }: MissionSummaryProps) {
  const ended = isMissionEnded(mission.status);
  const assignments = useAssignments(mission.id, ended);
  const probability = useProbability(mission.id);
  if (!ended) return null;
  return (
    <div className={`${styles.inspector} ${styles.scrolling} ${styles.summary}`}>
      <EndedSummary
        mission={mission}
        polygons={data.polygons.data}
        participants={data.participants.data}
        reports={data.reports.data}
        sos={data.sos.data}
        events={data.timeline.data}
        assignments={assignments.data}
        foundOnMap={probability.data?.located}
        onOpenSearcher={nav.openSearcher}
        onOpenTimeline={() => nav.setView('timeline')}
      />
    </div>
  );
}
