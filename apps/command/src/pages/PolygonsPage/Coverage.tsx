import type { MissionPolygon } from '@trace/schemas';
import styles from './PolygonsPage.module.css';

/** The polygon's coverage as a bar and a percent, or that it is not calculated yet. */
export function Coverage({ polygon }: { polygon: MissionPolygon }) {
  if (polygon.coverage === null) return <span className={styles.meta}>טרם חושב</span>;
  const percent = Math.round(polygon.coverage);
  return (
    <span className={styles.coverage}>
      <span
        className={styles.bar}
        role="progressbar"
        aria-label={`כיסוי ${polygon.name}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent}
      >
        <span className={styles.fill} style={{ inlineSize: `${percent}%` }} />
      </span>
      <span className={styles.num}>{percent}%</span>
    </span>
  );
}
