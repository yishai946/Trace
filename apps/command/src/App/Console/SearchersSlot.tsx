import { isMissionEnded } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import { useAssignmentAdvice } from '../../mission/assignmentAdvice/useAssignmentAdvice';
import { SearchersPage } from '../../pages/SearchersPage';
import { activeSosIds, outsideIds } from './missionWarnings';
import type { SearcherActions } from '../../mission/useSearcherActions';
import type { MissionData } from './useMissionData';

/** The searcher pool page with the mission's searchers and polygons, and what the commander can do from a row. */
export function SearchersSlot({
  mission,
  data,
  onOpen,
  onShowOnMap,
  actions,
}: {
  mission: Mission;
  data: MissionData;
  onOpen: (participantId: string) => void;
  onShowOnMap: (participantId: string) => void;
  actions: SearcherActions;
}) {
  const advice = useAssignmentAdvice(
    mission.id,
    data.polygons.data,
    data.participants.data,
    !isMissionEnded(mission.status),
  );
  return (
    <SearchersPage
      participants={data.participants.data}
      outside={outsideIds(data)}
      sos={activeSosIds(data)}
      missionEnded={isMissionEnded(mission.status)}
      polygons={data.polygons.data ?? []}
      advice={advice}
      loadFailed={data.participants.isError}
      onRetry={() => void data.participants.refetch()}
      onOpen={onOpen}
      onShowOnMap={onShowOnMap}
      {...actions}
    />
  );
}
