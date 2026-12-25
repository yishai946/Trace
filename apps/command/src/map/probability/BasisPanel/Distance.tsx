import type { ProbabilityBasis } from '@trace/schemas';
import { countOf } from '../../../plural';
import { groundName, israelFitText } from '../fit';
import styles from './BasisPanel.module.css';

const km = (value: number) => `${Number(value.toFixed(value < 10 ? 1 : 0))}`;

/** The book's distance table the map used: the percentiles, where they come from, and any replacement of the table. */
export function Distance({ distance }: { distance: ProbabilityBasis['distance'] }) {
  const [, p50 = 0, p75 = 0, p95 = 0] = distance.percentilesKm;
  const fit = israelFitText(distance);
  return (
    <>
      <p className={styles.text}>
        חצי מהנעדרים נמצאו עד {km(p50)} ק״מ, 75% עד {km(p75)}, 95% עד {km(p95)} ק״מ.
      </p>
      <p className={styles.note}>
        {groundName(distance)} · עמוד {distance.source.printedPage}
        {distance.cases !== null && ` · ${countOf(distance.cases, 'מקרה אחד', 'מקרים')}`}
        {distance.subgroup && ` · ${distance.subgroup}`}
      </p>
      {fit && <p className={styles.note}>{fit}</p>}
      {distance.selection === 'replaced' && (
        <p className={styles.warning}>
          אין בספר טבלה ל{groundName(distance.requested)} לקטגוריה הזאת. שימשה במקומה הטבלה של {groundName(distance)}.
        </p>
      )}
      {distance.selection === 'default' && (
        <p className={styles.warning}>לא הוגדר סוג שטח: שימשה טבלת ברירת מחדל, {groundName(distance)}.</p>
      )}
    </>
  );
}
