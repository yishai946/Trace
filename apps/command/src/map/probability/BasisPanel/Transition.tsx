import type { ProbabilityBasis } from '@trace/schemas';
import { groundName } from '../fit';
import styles from './BasisPanel.module.css';

/** The second table of the transition zone, and that the zone itself is our estimate (UC-C24, #884). */
export function Transition({ basis }: { basis: ProbabilityBasis }) {
  const { transition, distance } = basis;
  if (!transition) return null;
  const { alternate, zone } = transition;
  return (
    <>
      <h3 className={styles.heading}>אזור מעבר</h3>
      <p className={styles.warning}>
        הנקודה באזור מעבר בין אקלים ממוזג ליבש. כל תא קיבל את הסיכוי הגבוה מבין שתי הטבלאות: {groundName(distance)} ו
        {groundName(alternate)} (עמוד {alternate.source.printedPage}).
      </p>
      <p className={styles.note}>גבולות האזור הם הערכה שלנו: {zone.reason}</p>
    </>
  );
}
