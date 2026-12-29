import type { Connection } from '../../components/ConnectionStatus';
import { TimelinePage } from '../../pages/TimelinePage';
import { PinnedSos } from '../../pages/TimelinePage/PinnedSos';
import type { ConsoleNav } from './useConsoleNav';
import type { SosActions } from './useMissionActions';
import type { MissionData } from './useMissionData';

/** The Timeline with the active SOS pinned above it, for the desktop page and the phone screen. */
export function TimelineSlot({
  data,
  nav,
  sosActions,
  phone,
}: {
  data: MissionData;
  nav: ConsoleNav;
  sosActions: SosActions;
  phone?: { connection: Connection };
}) {
  return (
    <TimelinePage
      phone={phone}
      events={data.timeline.data}
      loadFailed={data.timeline.isError}
      onRetry={() => void data.timeline.refetch()}
      onGo={nav.setView}
      sos={data.sos.data}
      sosRequest={nav.sosRequest}
      onSosRequestDone={nav.clearSosRequest}
      pinned={
        <PinnedSos
          sos={data.sos.data}
          loadFailed={data.sos.isError}
          onRetry={() => void data.sos.refetch()}
          participants={data.participants.data ?? []}
          {...sosActions}
        />
      }
    />
  );
}
