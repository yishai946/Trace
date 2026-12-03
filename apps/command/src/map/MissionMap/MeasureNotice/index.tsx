import type { LngLat } from '@trace/geo';
import { formatLength, measureLine } from '../../measure';
import styles from '../MissionMap.module.css';

/** The distance along the measuring line, or how to start one. */
export function MeasureNotice({ points }: { points: readonly LngLat[] }) {
  const { total, last } = measureLine(points);
  if (points.length < 2) {
    return (
      <p className={styles.hint}>לחץ על המפה להתחלת מדידה, והמשך ללחוץ להוספת נקודות. Enter מסיים, Escape מבטל.</p>
    );
  }
  return (
    <p className={styles.hint} role="status">
      סה״כ {formatLength(total)} · קטע אחרון {formatLength(last)}. Enter מסיים, Escape מבטל.
    </p>
  );
}
