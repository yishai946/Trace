import { isMissionEnded } from '@trace/domain';
import type { Mission } from '@trace/schemas';
import { useSmartAssignment } from '../../mission/smartAssignment/useSmartAssignment';
import { SmartAssignmentApproval } from '../../mission/SmartAssignmentDialog/SmartAssignmentApproval';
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
  const smart = useSmartAssignment(mission.id, data.polygons.data, data.participants.data);
  return (
    <>
      <SearchersPage
        onSmartAssign={actions.onAssign ? smart.open : undefined}
        smartReady={smart.ready}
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
      {smart.plan && (
        <SmartAssignmentApproval
          missionId={mission.id}
          plan={smart.plan}
          participants={data.participants.data ?? []}
          polygons={data.polygons.data ?? []}
          disabled={!actions.onAssign}
          onClose={smart.close}
        />
      )}
    </>
  );
}
