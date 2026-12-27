import type { ProbabilityBasis } from '@trace/schemas';
import { groundName } from '../fit';
import styles from './BasisPanel.module.css';

const km = (value: number) => `${Number(value.toFixed(value < 10 ? 1 : 0))}`;

/** The distances the map used, and a warning when they are not for the ground the commander set. */
export function Distance({ distance }: { distance: ProbabilityBasis['distance'] }) {
  const [, p50 = 0, p75 = 0, p95 = 0] = distance.percentilesKm;
  return (
    <>
      <h3 className={styles.heading}>מרחק מהנקודה</h3>
      <ul className={styles.list}>
        <li>50% עד {km(p50)} ק״מ</li>
        <li>75% עד {km(p75)} ק״מ</li>
        <li>95% עד {km(p95)} ק״מ</li>
      </ul>
      <p className={styles.note}>{groundName(distance)}</p>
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
