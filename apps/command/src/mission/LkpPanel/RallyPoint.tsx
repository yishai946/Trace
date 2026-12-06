import type { PointGeometry } from '@trace/schemas';
import styles from './LkpPanel.module.css';
import { coordinates } from './lkpText';

/** The mission's rally point, shown above the sightings so it is in view without opening its own panel (UC-C05). */
export function RallyPoint({ point }: { point: PointGeometry }) {
  return (
    <div className={styles.section}>
      <section aria-label="נקודת כינוס">
        <div className={styles.titleRow}>
          <h2 className={styles.title}>נקודת כינוס</h2>
          <span className={styles.badge} data-tone="ok">
            פעילה
          </span>
        </div>
        <span className={styles.num} dir="ltr">
          {coordinates(point)}
        </span>
      </section>
    </div>
  );
}
