import type { ThemeId } from '@trace/design';
import { canEndMissionLocated, isMissionEnded } from '@trace/domain';
import type { MapProvider } from '@trace/map';
import type { Mission, MissionPolygon, SessionUser } from '@trace/schemas';
import type { ReactNode } from 'react';
import type { ProfileMenuProps } from '../../components/ProfileMenu';
import type { Connection } from '../../components/ConnectionStatus';
import type { MapFocus } from '../../map/MissionMap';
import { alertsUnknownSos } from '../../mission/missionQueries';
import { PlaceSearch } from '../../map/PlaceSearch';
import { outsideSearchers } from '../../mission/outsideSearchers';
import { PhoneMissionScreen } from '../../mission/PhoneMissionScreen';
import { safetyWarnings } from '../../mission/safetyWarnings';
import type { ArrivalFeed } from '../../mission/SecondaryAlerts';
import { phoneScreenOf } from '../../mission/phoneScreen';
import { phoneMore, phoneScreens } from './phoneScreens';
import type { ConsoleNav } from './useConsoleNav';
import type { ConsoleNotifications } from './useConsoleNotifications';
import type { MessageSending, ReportActions, SightingActions, SosActions } from './useMissionActions';
import type { MissionData } from './useMissionData';

interface PhoneMissionProps {
  mission: Mission;
  user: SessionUser;
  /** Connected, and the open mission is live. */
  operational: boolean;
  missions: Mission[];
  data: MissionData;
  nav: ConsoleNav;
  connection: Connection;
  /** The map and what floats on it. */
  workspace: ReactNode;
  provider: MapProvider;
  themeId: ThemeId;
  reportActions: ReportActions;
  sosActions: SosActions;
  sightingActions: SightingActions;
  messageSending: MessageSending;
  arrivals: ArrivalFeed;
  notifications: ConsoleNotifications;
  /** The commander searched for a place: the map moves there. */
  onPlaceFound: (focus: MapFocus) => void;
  /** "הצג במפה" on a search area: the map selects it and moves there. */
  onOpenPolygon: (polygon: MissionPolygon) => void;
  /** Sign-out, for "עוד". */
  account: Omit<ProfileMenuProps, 'user'>;
}

/** The place search under the phone bar: choosing a place moves the map and closes it. */
const phoneSearch = (provider: MapProvider, onPlaceFound: (focus: MapFocus) => void) => (close: () => void) => (
  <PlaceSearch
    provider={provider}
    fullWidth
    autoFocus
    onSelect={(place) => {
      onPlaceFound({ center: place.center, bounds: place.bounds });
      close();
    }}
  />
);

/** The bell and the popups of the phone mission screen. */
const phoneNotifications = (n: ConsoleNotifications) => ({
  unreadCount: n.unreadCount,
  onOpenPage: n.openPage,
  popups: { toasts: n.popups, onOpen: n.open, onDismiss: n.dismissPopup, onOpenPage: n.openPage },
});

/** The open mission on a phone (wireframe Cm04): the map stage with the mission control over it (Cm13), or the search areas, Reports, Messages or Timeline screen in its place. */
export function PhoneMission({
  mission,
  user,
  operational,
  missions,
  data,
  nav,
  connection,
  workspace,
  provider,
  themeId,
  reportActions,
  sosActions,
  sightingActions,
  messageSending,
  arrivals,
  notifications,
  onPlaceFound,
  onOpenPolygon,
  account,
}: PhoneMissionProps) {
  const polygons = data.polygons.data ?? [];
  const screensInput = {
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
    account,
  };
  return (
    <PhoneMissionScreen
      key={mission.id}
      mission={mission}
      missions={missions}
      connection={connection}
      onSelectMission={nav.openMission}
      onShowAll={() => nav.openMission(null)}
      joinOpen={nav.panel === 'join'}
      onJoinOpenChange={(open) => nav.setPanelOpen('join', open)}
      notice={null}
      participants={data.participants.data}
      participantsFailed={data.participants.isError}
      polygons={polygons}
      workspace={workspace}
      screen={phoneScreenOf(nav.view)}
      searchersRequested={nav.view === 'searchers'}
      onScreenChange={nav.setView}
      reports={data.reports.data}
      reportsFailed={data.reports.isError}
      onOpenReport={nav.openReport}
      sos={data.sos.data}
      sosFailed={data.sos.isError}
      sosAlertFailed={alertsUnknownSos(data.sos)}
      onRetrySos={() => void data.sos.refetch()}
      onOpenSos={nav.openSos}
      outside={outsideSearchers(data.timeline.data ?? [], data.participants.data ?? [])}
      // From the sheet's searchers tab the panel opens without leaving the tab.
      onOpenSearcher={nav.view === 'searchers' ? nav.setSelectedSearcherId : nav.openSearcher}
      warnings={safetyWarnings({
        events: data.timeline.data ?? [],
        participants: data.participants.data ?? [],
        polygons,
        missionEnded: isMissionEnded(mission.status),
      })}
      arrivals={arrivals}
      control={{
        open: nav.panel === 'control',
        onOpenChange: (open) => (open ? nav.openControl() : nav.setPanelOpen('control', false)),
        canEnd: canEndMissionLocated(mission.status),
      }}
      notifications={phoneNotifications(notifications)}
      screens={phoneScreens(screensInput)}
      renderMore={phoneMore(screensInput)}
      renderSearch={phoneSearch(provider, onPlaceFound)}
    />
  );
}
