import type { LkpPoint } from '@trace/schemas';
import { timeLabelWithDate } from '../timeLabel';
import styles from './LkpPanel.module.css';
import { coordinates } from './lkpText';

/** The last-seen points before the current one, newest first, with the one chosen on the map marked. */
export function PreviousPoints({ points, selectedId }: { points: LkpPoint[]; selectedId: string | null }) {
  if (points.length === 0) return <p className={styles.hint}>אין נקודות נראה לאחרונה קודמות.</p>;
  return (
    <ul className={styles.history} aria-label="היסטוריה">
      {points.map((previous) => (
        <li key={previous.id} aria-current={previous.id === selectedId ? 'true' : undefined}>
          <span className={`${styles.historyText} ${styles.num}`} dir="ltr">
            {coordinates(previous.position)}
          </span>
          <span className={`${styles.meta} ${styles.num}`}>{timeLabelWithDate(previous.observedAt)}</span>
        </li>
      ))}
    </ul>
  );
}
