import { isMissionEnded } from '@trace/domain';
import type { Mission, MissionPolygon, Participant, Report, Sos } from '@trace/schemas';
import type { ReactNode } from 'react';
import { Overlays } from './Overlays';
import { PhoneBar } from './PhoneBar';
import { barNotifications, type PhoneNotifications } from './phoneNotifications';
import { phoneAlerts } from './phoneAlerts';
import styles from './PhoneMissionScreen.module.css';
import type { Connection } from '../../components/ConnectionStatus';
import { MissionSheet } from '../MissionSheet';
import type { OutsideSearcher } from '../outsideSearchers';
import type { SafetyWarning } from '../safetyWarnings';
import { OtherScreen } from './OtherScreen';
import { tabCounts } from './tabCounts';
import { useBarToggles, type MoreRow, type PhoneControl } from './useBarToggles';
import { useOverlayHeight } from './useOverlayHeight';
import { useSheetTabs } from './useSheetTabs';
import { MissionTabBar } from '../MissionTabBar';
import type { ArrivalFeed } from '../SecondaryAlerts';
import type { PhoneScreen } from '../phoneScreen';

interface PhoneMissionScreenProps {
  mission: Mission;
  missions: Mission[];
  connection: Connection;
  onSelectMission: (missionId: string) => void;
  onShowAll: () => void;
  joinOpen: boolean;
  onJoinOpenChange: (open: boolean) => void;
  notice: string | null;
  /** Undefined while they load. */
  participants: Participant[] | undefined;
  participantsFailed: boolean;
  polygons: MissionPolygon[];
  /** The map and what floats on it. */
  workspace: ReactNode;
  /** The place search, shown under the bar; `close` hides it. */
  renderSearch: (close: () => void) => ReactNode;
  /** The map stage, or the Reports, Messages or Timeline screen in its place. */
  screen: PhoneScreen;
  onScreenChange: (screen: PhoneScreen | 'searchers') => void;
  /** The screens that take the place of the map. */
  screens: Record<Exclude<PhoneScreen, 'map' | 'more'>, ReactNode>;
  /** "עוד", given the rows for what the bar has no room for. */
  renderMore: (rows: MoreRow[]) => ReactNode;
  /** The bell and the popups; missing, neither shows. */
  notifications?: PhoneNotifications;
  /** The mission's SOS, newest first. Undefined while they load. */
  sos: Sos[] | undefined;
  /** The SOS could not be loaded: its count on the tab bar shows "?". */
  sosFailed: boolean;
  /** The alert says the SOS state is unknown (`alertsUnknownSos`). */
  sosAlertFailed: boolean;
  onRetrySos: () => void;
  onOpenSos: () => void;
  /** Newest first. Undefined while they load. */
  reports: Report[] | undefined;
  reportsFailed: boolean;
  onOpenReport: (id: string) => void;
  /** Searchers outside their polygon now (UC-S04), outside the longest first. */
  outside?: OutsideSearcher[];
  onOpenSearcher?: (participantId: string) => void;
  /** The safety and Coverage warnings that hold now (UC-S04), most urgent first. */
  warnings?: SafetyWarning[];
  /** The mission control (wireframe Cm13), opened from the bar; it floats over the map and shares it with the join code and the search. */
  control?: PhoneControl;
  /** New reports and sightings: the banner and the numbers on the tabs (UC-C11, UC-C04). */
  arrivals?: ArrivalFeed;
  /** The console's view is "searchers", which the phone shows as the sheet's searchers tab over the map. */
  searchersRequested?: boolean;
}

/**
 * Command on the phone, the mission screen (Console "Command בטלפון", wireframe Cm04): the map full screen, a compact
 * top bar, a bottom sheet with alerts, searchers and reports, and a bottom tab bar. The "דיווחים" item replaces the map
 * with the Reports screen (wireframe Cm10), the "הודעות" item with the Messages screen (Cm11), and the "ציר זמן" item with
 * the Timeline (Cm14), where an active SOS is pinned. Remount it per mission.
 */
export function PhoneMissionScreen({
  mission,
  missions,
  connection,
  onSelectMission,
  onShowAll,
  joinOpen,
  onJoinOpenChange,
  notice,
  participants,
  participantsFailed,
  polygons,
  workspace,
  renderSearch,
  screen,
  onScreenChange,
  screens,
  renderMore,
  notifications,
  sos,
  sosFailed,
  sosAlertFailed,
  onRetrySos,
  onOpenSos,
  reports,
  reportsFailed,
  onOpenReport,
  outside = [],
  onOpenSearcher,
  warnings = [],
  control,
  arrivals,
  searchersRequested,
}: PhoneMissionScreenProps) {
  const { tab, setTab, expanded, setExpanded, navigate, current } = useSheetTabs(
    screen,
    onScreenChange,
    searchersRequested,
  );
  const bar = useBarToggles({ onJoinOpenChange, onScreenChange, control });
  const alert = phoneAlerts({ mission, reports, sos });
  const overlay = useOverlayHeight();
  const resume = control ? () => control.onOpenChange(true) : undefined;

  return (
    <div className={styles.phone}>
      {screen === 'map' ? (
        <div className={styles.stage} data-sheet={expanded ? 'expanded' : 'collapsed'} style={overlay.style}>
          {workspace}

          <MissionSheet
            tab={tab}
            onTabChange={setTab}
            expanded={expanded}
            onExpandedChange={setExpanded}
            participants={participants}
            participantsFailed={participantsFailed}
            polygons={polygons}
            reports={reports}
            reportsFailed={reportsFailed}
            onOpenReport={onOpenReport}
            outside={outside}
            missionEnded={isMissionEnded(mission.status)}
            onOpenSearcher={onOpenSearcher}
            notifications={notifications}
          />

          <Overlays
            alertsRef={overlay.measure}
            mission={mission}
            critical={alert.critical}
            sos={sos}
            sosFailed={sosAlertFailed}
            onRetrySos={onRetrySos}
            reports={reports}
            notice={notice}
            joinOpen={joinOpen}
            onCloseJoin={() => onJoinOpenChange(false)}
            search={bar.searchOpen ? renderSearch(bar.closeSearch) : null}
            onCloseSearch={bar.closeSearch}
            onOpenReport={onOpenReport}
            onOpenSos={onOpenSos}
            warnings={warnings}
            onOpenSearcher={(id) => onOpenSearcher?.(id)}
            onFinish={control?.canEnd ? () => control.onOpenChange(true) : undefined}
            arrivals={arrivals}
            onResume={resume}
            popups={notifications?.popups}
          />

          <PhoneBar
            mission={mission}
            missions={missions}
            connection={connection}
            onSelectMission={onSelectMission}
            onShowAll={onShowAll}
            onOpenMore={() => onScreenChange('more')}
            control={bar.control}
            notifications={barNotifications(notifications)}
          />
        </div>
      ) : (
        <OtherScreen
          screen={screen}
          content={screen === 'more' ? renderMore(bar.moreRows) : screens[screen]}
          sos={sos}
          sosFailed={sosAlertFailed}
          onRetrySos={onRetrySos}
          onOpenSos={() => onScreenChange('timeline')}
          status={mission.status}
          arrivals={arrivals}
          onResume={resume}
          popups={notifications?.popups}
        />
      )}

      <MissionTabBar current={current} onNavigate={navigate} counts={tabCounts(arrivals, sosFailed, alert.activeSos)} />
    </div>
  );
}
