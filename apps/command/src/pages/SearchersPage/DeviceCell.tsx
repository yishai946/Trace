import { LOW_BATTERY_PERCENT } from '@trace/domain';
import type { Participant } from '@trace/schemas';
import styles from './SearchersPage.module.css';
import { BatteryIcon } from '../../components/BatteryIcon';
import { timeLabel } from '../../mission/timeLabel';

/** The device in one cell: connectivity and battery, then when the searcher was last heard from (decisions 42, 44). */
export function DeviceCell({ participant: p }: { participant: Participant }) {
  const updatedAt = p.lastUpdateAt ?? p.positionAt;
  const lowBattery = p.battery !== null && p.battery !== undefined && p.battery.level < LOW_BATTERY_PERCENT;
  return (
    <span className={styles.device}>
      <span className={styles.deviceLine}>
        <span className={p.offline ? styles.warn : styles.ok}>{p.offline ? 'לא מקוון' : 'מקוון'}</span>
        <span className={[styles.battery, lowBattery ? styles.warn : styles.meta].join(' ')}>
          {p.battery ? <BatteryIcon level={p.battery.level} /> : null}
          <span className={styles.num}>{p.battery ? `${p.battery.level}%` : '—'}</span>
        </span>
      </span>
      <span className={styles.deviceLine}>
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
