import type { MapProvider } from '@trace/map';
import type { Mission } from '@trace/schemas';
import type { ReactNode } from 'react';
import { ConnectionStatus, type Connection } from '../../../components/ConnectionStatus';
import { MissionSwitcher } from '../../../components/MissionSwitcher';
import { NotificationBell } from '../../../components/NotificationBell';
import { ThemeToggle } from '../../../components/ThemeToggle';
import type { MapFocus } from '../../../map/MissionMap';
import { ActiveWarningsMenu } from '../../../mission/ActiveWarnings/ActiveWarningsMenu';
import { useClosedWarnings } from '../../../mission/SafetyAlert/useOpenWarnings';
import type { SafetyWarning } from '../../../mission/safetyWarnings';
import { SearchLauncher } from '../SearchLauncher';
import { DetailsButton } from './DetailsButton';
import type { ConsoleNav } from '../useConsoleNav';
import type { ConsoleNotifications } from '../useConsoleNotifications';
import styles from './AppBar.module.css';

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
 * The desktop top bar, as two floating groups so the map stays visible between them: at the start the brand, the open
 * mission and the place search (an icon that opens into a field); in the opposite corner the commander's own tools: the
 * closed safety warnings, the color scheme, the notifications, the connection and the profile. The mission details (with
 * the rally point, control and join code) open from the button beside the mission.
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
      <div className={`${styles.group} ${styles.start}`}>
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
            {/* The panel views (details, control, join code) all show the details page. */}
            <DetailsButton
              current={nav.panel !== null}
              onPress={() => nav.setView(nav.panel === null ? 'details' : 'map')}
            />
            <div className={styles.search}>
              <SearchLauncher
                provider={provider}
                onSelect={(place) => onPlaceFound({ center: place.center, bounds: place.bounds })}
              />
            </div>
          </>
        )}
      </div>
      <div className={`${styles.group} ${styles.end}`} role="group" aria-label="כלים אישיים">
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
