import type { MapProvider } from '@trace/map';
import type { Mission } from '@trace/schemas';
import type { ReactNode } from 'react';
import styles from '../App.module.css';
import { ConnectionStatus, type Connection } from '../../components/ConnectionStatus';
import { MissionSwitcher } from '../../components/MissionSwitcher';
import { NotificationBell } from '../../components/NotificationBell';
import { ThemeToggle } from '../../components/ThemeToggle';
import type { MapFocus } from '../../map/MissionMap';
import { ActiveWarningsMenu } from '../../mission/ActiveWarnings/ActiveWarningsMenu';
import { useClosedWarnings } from '../../mission/SafetyAlert/useOpenWarnings';
import type { SafetyWarning } from '../../mission/safetyWarnings';
import { SearchLauncher } from './SearchLauncher';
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
  /** The safety warnings that hold now; the closed ones have their button here. */
  warnings: SafetyWarning[];
}

/**
 * The desktop top bar, only as wide as what is in it so the map stays visible beside it: the open mission, the place
 * search (an icon that opens into a field), and the color scheme, the connection and the profile. The mission's own
 * views (rally point, control, details, join code) are in the mission navigation, not here.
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
  warnings,
}: AppBarProps) {
  const closedWarnings = useClosedWarnings(warnings);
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
      {mission && (
        <SearchLauncher
          provider={provider}
          onSelect={(place) => onPlaceFound({ center: place.center, bounds: place.bounds })}
        />
      )}
      <div className={styles.barEnd}>
        {mission && <ActiveWarningsMenu warnings={closedWarnings} onOpen={nav.openSearcher} />}
        <ThemeToggle />
        {mission && (
          <NotificationBell
            unreadCount={notifications.unreadCount}
            current={notifications.pageOpen}
            onPress={notifications.togglePage}
          />
        )}
        <ConnectionStatus connection={connection} />
        {profileMenu}
      </div>
    </header>
  );
}
