import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import type { Mission, MissionPolygon, SessionUser } from '@trace/schemas';
import type { ReactNode } from 'react';
import styles from '../App.module.css';
import { ConnectionStatus, type Connection } from '../../components/ConnectionStatus';
import type { ArrivalFeed } from '../../mission/SecondaryAlerts';
import type { MapFocus } from '../../map/MissionMap';
import { SkipToPopups } from '../../mission/NotificationToast';
import { AppBar } from './AppBar';
import { Lobby } from './Lobby';
import { missionWarnings } from './missionWarnings';
import { MissionPages } from './MissionPages';
import type { ConsoleNav } from './useConsoleNav';
import type { ConsoleNotifications } from './useConsoleNotifications';
import type { MessageSending, ReportActions, SearcherActions, SightingActions, SosActions } from './useMissionActions';
import type { MissionData } from './useMissionData';

interface DesktopProps {
  nav: ConsoleNav;
  provider: MapProvider;
  themeId: ThemeId;
  user: SessionUser;
  /** The mission on screen: none on the mission list and while a new mission is created. */
  mission: Mission | undefined;
  /** The commander's missions, newest first. Undefined while loading. */
  missions: Mission[] | undefined;
  missionsFailed: boolean;
  data: MissionData;
  /** The open mission's map and what floats on it, in the map view. */
  workspace: ReactNode;
  /** A network and a reachable server: missions can be created and the commander can sign out (UC-C01). */
  connected: boolean;
  /** Connected, and the open mission is live: new operational actions are allowed. */
  operational: boolean;
  connection: Connection;
  profileMenu: ReactNode;
  phone: boolean;
  onPlaceFound: (focus: MapFocus) => void;
  /** Shows a polygon of the search areas page on the map, selected. */
  onOpenPolygon: (polygon: MissionPolygon) => void;
  /** Opens a searcher over the map and centers the map on them. */
  onShowSearcher: (participantId: string) => void;
  /** Centers the map on the current last-seen point. */
  onShowLkp: () => void;
  reportActions: ReportActions;
  sosActions: SosActions;
  sightingActions: SightingActions;
  searcherActions: SearcherActions;
  messageSending: MessageSending;
  arrivals: ArrivalFeed;
  notifications: ConsoleNotifications;
}

/**
 * The console as the desktop lays it out: the map or a page under the app bar. A phone uses it only for the mission
 * list, which has its own top bar, and for the new-mission screen.
 */
export function Desktop({
  nav,
  provider,
  themeId,
  user,
  mission,
  missions,
  missionsFailed,
  data,
  workspace,
  connected,
  operational,
  connection,
  profileMenu,
  phone,
  onPlaceFound,
  onOpenPolygon,
  onShowSearcher,
  onShowLkp,
  notifications,
  ...actions
}: DesktopProps) {
  const shared = { nav, provider, themeId };

  return (
    <>
      <SkipToPopups show={!!mission && notifications.popups.length > 0} />
      {mission ? (
        workspace
      ) : (
        <Lobby
          {...shared}
          missions={missions}
          loadFailed={missionsFailed}
          connected={connected}
          phone={phone}
          phoneBar={
            <>
              <ConnectionStatus connection={connection} />
              {profileMenu}
            </>
          }
        />
      )}

      {mission && (
        <MissionPages
          {...shared}
          {...actions}
          mission={mission}
          user={user}
          operational={operational}
          data={data}
          notifications={notifications}
          onOpenPolygon={onOpenPolygon}
          onShowSearcher={onShowSearcher}
          onShowLkp={onShowLkp}
        />
      )}

      {mission && nav.createdNotice && (
        <p className={styles.notice} role="alert">
          {nav.createdNotice}
        </p>
      )}

      {(!phone || nav.creating) && (
        <AppBar
          {...shared}
          mission={mission}
          missions={missions ?? []}
          onPlaceFound={onPlaceFound}
          notifications={notifications}
          connection={connection}
          profileMenu={profileMenu}
          warnings={mission ? missionWarnings(mission, data) : []}
        />
      )}
    </>
  );
}
