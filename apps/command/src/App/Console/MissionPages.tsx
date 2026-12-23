import { canEndMissionLocated, canResumeMission, isMissionEnded } from '@trace/domain';
import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import type { Mission, MissionPolygon, SessionUser } from '@trace/schemas';
import type { ArrivalFeed } from '../../mission/SecondaryAlerts';
import { MissionLayout } from '../../mission/MissionLayout';
import { NotificationToast } from '../../mission/NotificationToast';
import { MessagesPage } from '../../pages/MessagesPage';
import { NotificationsPage } from '../../pages/NotificationsPage';
import { ReportsPage } from '../../pages/ReportsPage';
import { SearchersPage } from '../../pages/SearchersPage';
import { SosPage } from '../../pages/SosPage';
import { TimelinePage } from '../../pages/TimelinePage';
import { DetailsSlot } from './DetailsSlot';
import { missionWarnings, outsideIds } from './missionWarnings';
import { PageAlerts } from './PageAlerts';
import { PolygonsSlot } from './PolygonsSlot';
import { SightingsSlot } from './SightingsSlot';
import type { ConsoleNav } from './useConsoleNav';
import type { ConsoleNotifications } from './useConsoleNotifications';
import type { MessageSending, ReportActions, SearcherActions, SightingActions, SosActions } from './useMissionActions';
import type { MissionData } from './useMissionData';

interface MissionPagesProps {
  mission: Mission;
  user: SessionUser;
  /** Connected, and the open mission is live. */
  operational: boolean;
  data: MissionData;
  nav: ConsoleNav;
  provider: MapProvider;
  themeId: ThemeId;
  reportActions: ReportActions;
  sosActions: SosActions;
  sightingActions: SightingActions;
  searcherActions: SearcherActions;
  messageSending: MessageSending;
  arrivals: ArrivalFeed;
  notifications: ConsoleNotifications;
  onOpenPolygon: (polygon: MissionPolygon) => void;
}

/** The number on the SOS item: the active ones, or null (shown as "?") when the SOS could not be loaded. */
const sosCount = (sos: MissionData['sos']) =>
  sos.isError ? null : (sos.data?.filter((s) => s.status === 'active').length ?? 0);

/** The numbers after the navigation labels: the reports and sightings not yet seen, and the active SOS. */
const navCounts = (data: MissionData, arrivals: ArrivalFeed) => ({
  // The reports and sightings the commander has not seen: the number goes once the Reports view showed them.
  reports: arrivals.unseenReports,
  sightings: arrivals.unseenSightings,
  sos: sosCount(data.sos),
});

/** The mission's navigation and, beside it, the page of the open view. The map view has no page: the map shows. */
export function MissionPages({
  mission,
  user,
  operational,
  data,
  nav,
  provider,
  themeId,
  reportActions,
  sosActions,
  sightingActions,
  searcherActions,
  messageSending,
  arrivals,
  notifications,
  onOpenPolygon,
}: MissionPagesProps) {
  const { view } = nav;
  const polygons = data.polygons.data ?? [];
  const warnings = missionWarnings(mission, data);
  return (
    <MissionLayout
      missionName={mission.name}
      view={view}
      onNavigate={nav.setView}
      counts={navCounts(data, arrivals)}
      alert={
        <>
          <PageAlerts
            view={view}
            sos={data.sos}
            onOpenSos={nav.openSos}
            arrivals={arrivals}
            status={mission.status}
            onResume={canResumeMission(mission.status) ? nav.openControl : undefined}
            warnings={warnings}
            onOpenSearcher={nav.openSearcher}
          />
          <NotificationToast
            toasts={notifications.popups}
            onOpen={notifications.open}
            onDismiss={notifications.dismissPopup}
            onOpenPage={notifications.openPage}
          />
        </>
      }
    >
      <DetailsSlot {...{ mission, user, data, nav, provider, themeId, operational }} />
      {view === 'polygons' && <PolygonsSlot data={data} onOpen={onOpenPolygon} />}
      {view === 'searchers' && (
        <SearchersPage
          participants={data.participants.data}
          outside={outsideIds(data)}
          missionEnded={isMissionEnded(mission.status)}
          polygons={polygons}
          loadFailed={data.participants.isError}
          onRetry={() => void data.participants.refetch()}
          onOpen={nav.openSearcher}
          {...searcherActions}
        />
      )}
      {view === 'reports' && (
        <ReportsPage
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
          selectedId={nav.selectedReportId}
          onSelect={nav.setSelectedReportId}
          onOpenControl={canEndMissionLocated(mission.status) ? nav.openControl : undefined}
          {...reportActions}
        />
      )}
      {view === 'sightings' && <SightingsSlot mission={mission} data={data} nav={nav} actions={sightingActions} />}
      {view === 'messages' && (
        <MessagesPage
          key={mission.id}
          messages={data.messages.data}
          loadFailed={data.messages.isError}
          onRetry={() => void data.messages.refetch()}
          participants={data.participants.data}
          participantsFailed={data.participants.isError}
          polygons={polygons}
          {...messageSending}
        />
      )}
      {view === 'sos' && (
        <SosPage
          sos={data.sos.data}
          loadFailed={data.sos.isError}
          onRetry={() => void data.sos.refetch()}
          participants={data.participants.data ?? []}
          {...sosActions}
        />
      )}
      {view === 'notifications' && (
        <NotificationsPage
          notifications={notifications.notifications}
          onOpen={notifications.open}
          onMarkAllRead={notifications.markAllRead}
        />
      )}
      {view === 'timeline' && (
        <TimelinePage
          events={data.timeline.data}
          loadFailed={data.timeline.isError}
          onRetry={() => void data.timeline.refetch()}
          onGo={nav.setView}
          sos={data.sos.data}
        />
      )}
    </MissionLayout>
  );
}
