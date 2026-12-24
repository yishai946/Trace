import type { MissionStatus } from '@trace/domain';
import { MISSION_STATUS_LABELS } from '../missionStatus';
import styles from './MissionStatusBadge.module.css';

/** The mission's state as a Trace Console Badge: a word in its state colour, with a live dot while it runs. */
export function MissionStatusBadge({ status }: { status: MissionStatus }) {
  const { label, tone } = MISSION_STATUS_LABELS[status];
  return (
    <span className={styles.badge} data-tone={tone}>
      {tone !== 'ended' && <span className={styles.dot} aria-hidden="true" />}
      {label}
    </span>
  );
}
