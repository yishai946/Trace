import { REPORT_TYPE_LABELS } from '@trace/domain';
import { Button } from '../../components/Button';
import { CallsignChip } from '../../components/CallsignChip';
import type { Arrival } from '../arrivals';
import { timeLabel } from '../timeLabel';
import styles from './ArrivalAlert.module.css';

export interface ArrivalAlertProps {
  /** What came in and was not seen, newest first. */
  arrivals: Arrival[];
  onOpen: (arrival: Arrival) => void;
  onDismiss: () => void;
  /** The phone: one line under the top bar. */
  compact?: boolean;
}

const nameOf = ({ what }: Arrival) => (what === 'sighting' ? 'תצפית על הנעדר' : `דיווח, ${REPORT_TYPE_LABELS[what]}`);

/**
 * A new report or sighting (UC-C11, UC-C04): it floats like the other alerts, so a commander looking at the map does
 * not find it minutes later as a diamond. The newest shows, and the badge counts them. It is not urgent like the SOS
 * or a safety warning, so it has a button to close it.
 */
export function ArrivalAlert({ arrivals, onOpen, onDismiss, compact }: ArrivalAlertProps) {
  const latest = arrivals[0];
  if (!latest) return null;
  return (
    <section
      className={styles.alert}
      data-compact={compact || undefined}
      role="alert"
      aria-label={`חדש: ${nameOf(latest)}`}
    >
      <span className={styles.badge}>{arrivals.length > 1 ? `חדש · ${arrivals.length}` : 'חדש'}</span>
      <div className={styles.text}>
        <b>{nameOf(latest)}</b> מ-{latest.by.callsign !== null && <CallsignChip callsign={latest.by.callsign} />}{' '}
        {latest.by.name},{' '}
        <time className={styles.num} dateTime={latest.at}>
          {timeLabel(latest.at)}
        </time>
        {latest.text && <span className={styles.meta}>{latest.text}</span>}
      </div>
      <Button onPress={() => onOpen(latest)}>פתח</Button>
      <Button onPress={onDismiss}>סגור</Button>
    </section>
  );
}
