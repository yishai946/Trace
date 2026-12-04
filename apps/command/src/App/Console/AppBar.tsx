import type { MapProvider } from '@trace/map';
import type { Mission } from '@trace/schemas';
import type { ReactNode } from 'react';
import styles from '../App.module.css';
import { ConnectionStatus, type Connection } from '../../components/ConnectionStatus';
import { MissionSwitcher } from '../../components/MissionSwitcher';
import { NotificationBell } from '../../components/NotificationBell';
import { ThemeToggle } from '../../components/ThemeToggle';
import type { MapFocus } from '../../map/MissionMap';
import { PlaceSearch } from '../../map/PlaceSearch';
import type { ConsoleNav } from './useConsoleNav';
import type { ConsoleNotifications } from './useConsoleNotifications';

interface AppBarProps {
  /** The open mission; undefined on the mission list and while creating a mission. */
  mission: Mission | undefined;
  missions: Mission[];
  nav: ConsoleNav;
  provider: MapProvider;
  /** The commander searched for a place: the map moves there. */
  onPlaceFound: (focus: MapFocus) => void;
  /** The bell shows with a mission open. */
  notifications: ConsoleNotifications;
  connection: Connection;
  profileMenu: ReactNode;
}

/**
 * The desktop top bar: the open mission at the start, the place search in the middle, and at the end the color scheme,
 * the connection and the profile. The mission's own views (rally point, control, details, join code) are in the
 * mission navigation, not here.
 */
export function AppBar({
  mission,
  missions,
  nav,
  provider,
  onPlaceFound,
  notifications,
  connection,
  profileMenu,
}: AppBarProps) {
  return (
    <header className={styles.appbar}>
      <div className={styles.barStart}>
        <span className={styles.brand}>Trace</span>
        {mission && (
          <>
            <span className={styles.sep} aria-hidden="true" />
            <div className={styles.mission}>
              <MissionSwitcher
                mission={mission}
                missions={missions}
                onSelect={nav.openMission}
                onShowAll={() => nav.openMission(null)}
              />
            </div>
          </>
        )}
      </div>
      <div className={styles.search}>
        {mission && (
          <PlaceSearch
            provider={provider}
            onSelect={(place) => onPlaceFound({ center: place.center, bounds: place.bounds })}
          />
        )}
      </div>
      <div className={styles.barEnd}>
        <ThemeToggle />
        {mission && (
          <NotificationBell
            unreadCount={notifications.unreadCount}
            current={notifications.pageOpen}
            onPress={notifications.openPage}
          />
        )}
        <ConnectionStatus connection={connection} />
        {profileMenu}
      </div>
    </header>
  );
}
