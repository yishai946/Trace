import type { PointGeometry } from '@trace/schemas';
import { dateTimeLabel } from '../../timeLabel';
import { coordinates } from '../lkpText';
import styles from './AddSighting.module.css';

/** A last-seen point as the comparison reads it: when it was seen and where. */
export interface LkpSide {
  observedAt: string;
  position: PointGeometry;
}

/** One column of the comparison: the point's title, its time and its place. */
export function Side({ title, side, tone }: { title: string; side: LkpSide | null; tone: 'current' | 'new' }) {
  return (
    <section className={styles.side} data-side={tone} aria-label={title}>
      <h3 className={styles.sideTitle}>{title}</h3>
      {side ? (
        <>
          <span className={styles.num}>{dateTimeLabel(side.observedAt)}</span>
          <span className={styles.coordinates} dir="ltr">
            {coordinates(side.position)}
          </span>
        </>
      ) : (
        <span className={styles.hint}>אין נקודה קודמת</span>
      )}
    </section>
  );
}
