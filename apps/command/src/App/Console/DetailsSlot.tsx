import type { Mission, SessionUser } from '@trace/schemas';
import { JoinCodePanel } from '../../mission/JoinCodePanel';
import { MissionDetailsPage } from '../../pages/MissionDetailsPage';
import type { ConsoleNav } from './useConsoleNav';
import type { MissionData } from './useMissionData';

interface DetailsSlotProps {
  mission: Mission;
  user: SessionUser;
  data: MissionData;
  nav: ConsoleNav;
  /** Connected, and the open mission is live: the details can be saved. */
  operational: boolean;
}

/** The mission details page (UC-C03) and the join code page (UC-C02), the two views of the navigation that hold no map. */
export function DetailsSlot({ mission, user, data, nav, operational }: DetailsSlotProps) {
  if (nav.view === 'join') return <JoinCodePanel mission={mission} />;
  if (nav.view !== 'details') return null;
  return (
    <MissionDetailsPage
      key={`details-${mission.id}`}
      mission={mission}
      commanderName={user.name}
      searcherCount={(data.participants.data ?? []).filter((p) => p.status !== 'ended').length}
      online={operational}
      changes={{
        events: data.timeline.data,
        loadFailed: data.timeline.isError,
        onRetry: () => void data.timeline.refetch(),
      }}
      onOpenTimeline={() => nav.setView('timeline')}
      onClose={() => nav.setView('map')}
    />
  );
}
