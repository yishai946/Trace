import type { MissionStatus } from '@trace/domain';
import { Button } from '../../components/Button';
import styles from './PausedAlert.module.css';

export interface PausedAlertProps {
  status: MissionStatus;
  /** Opens the mission control, where the search is resumed (UC-C15). Missing: it cannot be resumed from here. */
  onResume?: () => void;
  /** The phone: one line under the top bar. */
  compact?: boolean;
}

/**
 * The search is paused (UC-C15): a banner for as long as it lasts, so a paused mission is not told apart by a dot in
 * the title only. A phone sends its location only while searching
 * (#566), and the banner says so.
 */
export function PausedAlert({ status, onResume, compact }: PausedAlertProps) {
  if (status !== 'paused') return null;
  return (
    <section className={styles.alert} data-compact={compact || undefined} role="status" aria-label="החיפוש מושהה">
      <span className={styles.badge}>מושהה</span>
      <div className={styles.text}>החיפוש מושהה. מיקום המחפשים לא מתעדכן.</div>
      {onResume && <Button onPress={onResume}>חדש חיפוש</Button>}
    </section>
  );
}
