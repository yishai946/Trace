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
 * The device in one cell: connectivity with a dot, the battery, and below them when the searcher was last heard from
 * (decisions 42, 44). Only a searcher who is searching has a device state: outside a search the phone is idle, not offline.
 */
export function DeviceCell({ participant: p }: { participant: Participant }) {
  if (!isSearching(p)) return <span className={styles.meta}>לא בחיפוש</span>;

  const updatedAt = p.lastUpdateAt ?? p.positionAt;
  const lowBattery = p.battery != null && p.battery.level < LOW_BATTERY_PERCENT;

  return (
    <span className={styles.device}>
      <span className={styles.deviceLine}>
        <span className={p.offline ? styles.dotWarn : styles.dotOk} aria-hidden="true" />
        <span className={p.offline ? styles.warn : styles.ok}>{p.offline ? 'לא מקוון' : 'מקוון'}</span>
        {p.battery ? (
          <span className={styles.battery}>
            <BatteryIcon level={p.battery.level} tone={batteryTone(p.battery.level)} />
            <span className={lowBattery ? [styles.num, styles.warning].join(' ') : styles.num}>{p.battery.level}%</span>
          </span>
        ) : null}
      </span>
      {p.gpsUnavailableSince ? (
        <span className={styles.warning}>
          GPS לא זמין מ-
          <time dateTime={p.gpsUnavailableSince} className={styles.num}>
            {timeLabel(p.gpsUnavailableSince)}
          </time>
        </span>
      ) : null}
      {updatedAt ? (
        <span className={styles.meta}>
          {p.offline ? 'נראה לאחרונה' : 'עודכן'}{' '}
          <time dateTime={updatedAt} className={styles.num}>
            {timeLabel(updatedAt)}
          </time>
        </span>
      ) : (
        <span className={styles.meta}>אין עדיין</span>
      )}
    </span>
  );
}
