import type { LngLat } from '@trace/geo';
import { formatLength, measureLine } from '../../measure';
import styles from '../MissionMap.module.css';

interface MeasureNoticeProps {
  points: readonly LngLat[];
  /** Ends the measurement without keeping it: for touch, which has no Escape. */
  onCancel: () => void;
}

/** The distance along the measuring line, or how to start one. */
export function MeasureNotice({ points, onCancel }: MeasureNoticeProps) {
  const { total, last } = measureLine(points);
  const cancel = (
    <button type="button" className={styles.hintAction} onClick={onCancel}>
      ביטול
    </button>
  );
  if (points.length < 2) {
    return (
      <p className={styles.hint}>
        לחץ על המפה להתחלת מדידה, והמשך ללחוץ להוספת נקודות. Enter מסיים, Escape מבטל. {cancel}
      </p>
    );
  }
  return (
    <p className={styles.hint} role="status">
      סה״כ {formatLength(total)} · קטע אחרון {formatLength(last)}. Enter מסיים, Escape מבטל. {cancel}
    </p>
  );
}
