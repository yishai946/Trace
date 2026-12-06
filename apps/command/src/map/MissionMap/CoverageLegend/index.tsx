import { HEAT_FULL_VISITORS } from '@trace/map';
import styles from './CoverageLegend.module.css';

/** Explains the coverage heat: a cell is redder the more different searchers passed through it. Not by color alone. */
export function CoverageLegend() {
  return (
    <div className={styles.legend} role="group" aria-label="מקרא כיסוי">
      <p className={styles.title}>כיסוי לפי מחפשים שונים בתא</p>
      <div className={styles.bar} aria-hidden="true" />
      <div className={styles.scale}>
        <span>מחפש אחד</span>
        <span>{HEAT_FULL_VISITORS} מחפשים ומעלה</span>
      </div>
      <p className={styles.note}>התא צבוע בצבע השטח, ואדום יותר ככל שעברו בו יותר מחפשים.</p>
    </div>
  );
}
