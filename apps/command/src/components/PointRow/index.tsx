import type { LngLat } from '@trace/geo';
import type { ReactNode } from 'react';
import { formatCoordinate } from '../../pages/NewMissionPage/newMissionForm';
import styles from './PointRow.module.css';

interface PointRowProps {
  label: string;
  /** What follows the label on its line: the point's state or its place name. */
  detail?: ReactNode;
  /** Null when no point is set. */
  point: LngLat | null;
  /** The button that changes the point; none when it cannot be changed. */
  action?: ReactNode;
}

/** A point of the mission to read, in two short lines: what it is, then where it is, with its button at the end. */
export function PointRow({ label, detail, point, action }: PointRowProps) {
  return (
    <div className={styles.row}>
      <div className={styles.text}>
        <div className={styles.caption}>
          <h3 className={styles.label}>{label}</h3>
          {detail}
        </div>
        <p className={styles.coords} dir="ltr">
          {point ? `${formatCoordinate(point[1])}, ${formatCoordinate(point[0])}` : 'לא נקבע'}
        </p>
      </div>
      {action}
    </div>
  );
}
