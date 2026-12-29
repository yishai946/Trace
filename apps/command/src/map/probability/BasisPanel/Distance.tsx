import type { ProbabilityBasis } from '@trace/schemas';
import { groundName } from '../fit';
import styles from './BasisPanel.module.css';

const km = (value: number) => `${Number(value.toFixed(value < 10 ? 1 : 0))}`;

/** The distances the map used, and a warning when they are not for the ground the commander set. */
export function Distance({ distance }: { distance: ProbabilityBasis['distance'] }) {
  const [, p50 = 0, p75 = 0, p95 = 0] = distance.percentilesKm;
  return (
    <>
      <h3 className={styles.heading}>כמה רחוק נמצאו נעדרים כאלה</h3>
      <ul className={styles.rings}>
        {[
          ['50%', p50],
          ['75%', p75],
          ['95%', p95],
        ].map(([share, distanceKm]) => (
          <li key={share} className={styles.ring}>
            <span className={styles.subject}>עד {km(Number(distanceKm))} ק״מ</span>
            <span className={styles.note}>{share} מהם</span>
          </li>
        ))}
      </ul>
      {distance.selection === 'replaced' && (
        <p className={styles.warning}>
          אין נתונים ל{groundName(distance.requested)}: שימשו נתוני {groundName(distance)}.
        </p>
      )}
      {distance.selection === 'default' && (
        <p className={styles.warning}>לא הוגדר סוג שטח: שימשו נתוני ברירת מחדל, {groundName(distance)}.</p>
      )}
    </>
  );
}
