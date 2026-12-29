import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import type { Mission, MissionPolygon, SessionUser } from '@trace/schemas';
import type { Connection } from '../../components/ConnectionStatus';
import { MorePage } from '../../pages/MorePage';
import { NotificationsPage } from '../../pages/NotificationsPage';
import { TimelinePage } from '../../pages/TimelinePage';
import type { MoreRow } from '../../mission/PhoneMissionScreen/useBarToggles';
import type { ProfileMenuProps } from '../../components/ProfileMenu';
import { PhoneMessagesPage } from '../../pages/PhoneMessagesPage';
import { DetailsSlot } from './DetailsSlot';
import { PolygonsSlot } from './PolygonsSlot';
import { SightingsSlot } from './SightingsSlot';
import { PhoneReportsPage } from '../../pages/PhoneReportsPage';
import { PinnedSos } from '../../pages/TimelinePage/PinnedSos';
import type { ConsoleNav } from './useConsoleNav';
import type { ConsoleNotifications } from './useConsoleNotifications';
import type { MessageSending, ReportActions, SightingActions, SosActions } from './useMissionActions';
import type { MissionData } from './useMissionData';

interface PhoneScreensInput {
  mission: Mission;
  user: SessionUser;
  /** Connected, and the mission is live: the details can be saved. */
  operational: boolean;
  data: MissionData;
  nav: ConsoleNav;
  connection: Connection;
  provider: MapProvider;
  themeId: ThemeId;
  notifications: ConsoleNotifications;
  reportActions: ReportActions;
  sosActions: SosActions;
  sightingActions: SightingActions;
  messageSending: MessageSending;
  onOpenPolygon: (polygon: MissionPolygon) => void;
  /** Sign-out and the account, for "עוד". */
  account: Omit<ProfileMenuProps, 'user'>;
}

/** "עוד" of the open mission: the rows the phone bar has no room for, then the account. */
export function phoneMore({ user, account, connection, nav }: PhoneScreensInput) {
  return (barRows: MoreRow[]) => (
    <MorePage
      user={user}
      {...account}
      connection={connection}
      onShowAllMissions={() => nav.openMission(null)}
      missionRows={barRows}
    />
  );
}

/** The phone screens that take the place of the map: search areas (Cm07), Reports (Cm10), Sightings (from Reports), Messages (Cm11), the Timeline (Cm14), the notifications and the mission details (Cm05). */
export function phoneScreens({
  mission,
  user,
  operational,
  data,
  nav,
  connection,
  provider,
  themeId,
  notifications,
  reportActions,
  sosActions,
  sightingActions,
  messageSending,
  onOpenPolygon,
}: PhoneScreensInput) {
  const polygons = data.polygons.data ?? [];
  return {
    details: <DetailsSlot {...{ mission, user, data, nav, provider, themeId, operational }} phone />,
    polygons: <PolygonsSlot {...{ mission, operational, data, nav }} onOpen={onOpenPolygon} phone />,
    timeline: (
      <TimelinePage
        phone={{ connection }}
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
    ),
    notifications: <NotificationsPage phone={{ connection }} {...notifications.pageProps} />,
    messages: (
      <PhoneMessagesPage
        key={mission.id}
        messages={data.messages.data}
        loadFailed={data.messages.isError}
        onRetry={() => void data.messages.refetch()}
        participants={data.participants.data}
        participantsFailed={data.participants.isError}
        polygons={polygons}
        connection={connection}
        {...messageSending}
      />
    ),
    reports: (
      <PhoneReportsPage
        key={mission.id}
        reports={data.reports.data}
        loadFailed={data.reports.isError}
        onRetry={() => void data.reports.refetch()}
        mission={mission}
        polygons={polygons}
        participants={data.participants.data ?? []}
        sightings={data.sightings.data}
        lkps={data.lkps.data}
        provider={provider}
        themeId={themeId}
        connection={connection}
        selectedId={nav.selectedReportId}
        onSelect={nav.setSelectedReportId}
        onOpenSightings={() => nav.setView('sightings')}
        {...reportActions}
      />
    ),
    sightings: (
      <SightingsSlot
        mission={mission}
        data={data}
        nav={nav}
        actions={sightingActions}
        phone={{ connection, onBack: () => nav.setView('reports') }}
      />
    ),
  };
}
