import type { Participant } from '@trace/schemas';
import styles from './SearchersPage.module.css';
import { BatteryReading } from './BatteryReading';
import { lastGpsState, lastReportAt } from '../../mission/participantStatus';
import { timeLabelWithDate } from '../../mission/timeLabel';

const GPS_TEXT = { lost: 'GPS לא זמין', ok: 'GPS תקין' };

/**
 * The device of a searcher who is not searching: the phone is no longer tracked, so this is the last data it sent,
 * muted and dated, never shown as live. A searcher who never reported has none.
 */
export function LastDeviceCell({ participant: p }: { participant: Participant }) {
  const updatedAt = lastReportAt(p);
  const gps = lastGpsState(p);
  const idle = <span className={styles.meta}>לא בחיפוש</span>;
  if (!updatedAt && !p.battery && !gps) return idle;

  return (
    <span className={[styles.device, styles.meta].join(' ')}>
      <BatteryReading level={p.battery?.level} tone="muted" />
      <span className={styles.deviceInfo}>
        {idle}
        {gps && <span>{GPS_TEXT[gps]}</span>}
        {updatedAt && (
          <span>
            אחרון:{' '}
            <time dateTime={updatedAt} className={styles.num}>
              {timeLabelWithDate(updatedAt)}
            </time>
          </span>
        )}
      </span>
    </span>
  );
}
