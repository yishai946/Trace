import { LOW_BATTERY_PERCENT } from '@trace/domain';
import type { Participant } from '@trace/schemas';
import styles from './SearchersPage.module.css';
import { BatteryIcon, type BatteryIconTone } from '../../components/BatteryIcon';
import { isSearching } from '../../mission/participantStatus';
import { timeLabel } from '../../mission/timeLabel';

const HIGH_BATTERY_PERCENT = 75;

function batteryTone(level: number): BatteryIconTone {
  if (level < LOW_BATTERY_PERCENT) return 'warning';
  return level > HIGH_BATTERY_PERCENT ? 'success' : 'muted';
}

/**
 * The device in one cell: battery and connectivity, then when the searcher was last heard from (decisions 42, 44).
 * Only a searcher who is searching has a device state: outside a search the phone is idle, not offline.
 */
export function DeviceCell({ participant: p }: { participant: Participant }) {
  if (!isSearching(p)) return <span className={styles.meta}>לא בחיפוש</span>;

  const updatedAt = p.lastUpdateAt ?? p.positionAt;
  const lowBattery = p.battery != null && p.battery.level < LOW_BATTERY_PERCENT;

  return (
    <span className={styles.device}>
      <span className={styles.battery}>
        {p.battery ? <BatteryIcon level={p.battery.level} tone={batteryTone(p.battery.level)} /> : null}
        <span className={lowBattery ? [styles.num, styles.warning].join(' ') : styles.num}>
          {p.battery ? `${p.battery.level}%` : '—'}
        </span>
      </span>
      <span className={styles.deviceInfo}>
        <span className={p.offline ? styles.warn : styles.ok}>{p.offline ? 'לא מקוון' : 'מקוון'}</span>
        {p.gpsUnavailableSince ? (
          <span className={styles.warning}>
            GPS לא זמין מ-
            <time dateTime={p.gpsUnavailableSince} className={styles.num}>
              {timeLabel(p.gpsUnavailableSince)}
            </time>{' '}
          </span>
        ) : null}
        {updatedAt ? (
          <time dateTime={updatedAt} className={[styles.num, styles.meta].join(' ')}>
            {timeLabel(updatedAt)}
          </time>
        ) : (
          <span className={styles.meta}>אין עדיין</span>
        )}
      </span>
    </span>
  );
}
