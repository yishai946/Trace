import type { Mission } from '@trace/schemas';
import { Button } from '../../components/Button';
import { ConnectionStatus, type Connection } from '../../components/ConnectionStatus';
import { MissionSwitcher } from '../../components/MissionSwitcher';
import { NotificationBell } from '../../components/NotificationBell';
import { TraceMark } from '../../components/TraceMark';
import styles from './PhoneMissionScreen.module.css';

interface PhoneBarProps {
  mission: Mission;
  missions: Mission[];
  connection: Connection;
  onSelectMission: (missionId: string) => void;
  onShowAll: () => void;
  /** Opens "עוד" (wireframe Cm16): the mission's details, join code, place search and Timeline, and the account; missing, no button. */
  onOpenMore?: () => void;
  /** The mission control button (wireframe Cm13); missing, no button. */
  control?: { open: boolean; onToggle: () => void };
  /** The notifications bell; missing, no button. */
  notifications?: { unreadCount: number; onOpen: () => void };
}

/** Icons from wireframe Cm04. */
const icon = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
} as const;

/**
 * The compact top bar of the phone mission screen: the mission, the connection, the notifications, "עוד" and the mission
 * control. A phone has room for no more, so the join code, the place search and the details are rows of "עוד".
 */
export function PhoneBar({
  mission,
  missions,
  connection,
  onSelectMission,
  onShowAll,
  onOpenMore,
  control,
  notifications,
}: PhoneBarProps) {
  return (
    <header className={styles.bar}>
      <span className={styles.brand}>
        <TraceMark size={18} />
      </span>
      <div className={styles.mission}>
        <MissionSwitcher mission={mission} missions={missions} onSelect={onSelectMission} onShowAll={onShowAll} />
      </div>
      <ConnectionStatus connection={connection} />
      <div className={styles.actions}>
        {notifications && <NotificationBell unreadCount={notifications.unreadCount} onPress={notifications.onOpen} />}
        {onOpenMore && (
          <Button variant="icon" aria-label="עוד" onPress={onOpenMore}>
            <svg {...icon}>
              <circle cx="5" cy="12" r="1" />
              <circle cx="12" cy="12" r="1" />
              <circle cx="19" cy="12" r="1" />
            </svg>
          </Button>
        )}
        {control && (
          <Button variant="icon" aria-label="בקרת מסע" aria-expanded={control.open} onPress={control.onToggle}>
            <svg {...icon}>
              <path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12" />
              <circle cx="16" cy="6" r="2" />
              <circle cx="10" cy="12" r="2" />
              <circle cx="18" cy="18" r="2" />
            </svg>
          </Button>
        )}
      </div>
    </header>
  );
}
