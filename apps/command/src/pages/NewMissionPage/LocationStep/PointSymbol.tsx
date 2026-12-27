import styles from './LocationStep.module.css';

/** The map symbol of the point, as the map draws it (Trace Console MapSymbols). */
export function PointSymbol({ kind }: { kind: 'lkp' | 'rally' }) {
  return kind === 'lkp' ? (
    <svg viewBox="-14 -14 28 28" aria-hidden="true" className={styles.symbol}>
      <circle className={styles.lkp} r="8" />
      <path className={styles.lkp} d="M0 -13V-5M0 5V13M-13 0H-5M5 0H13" />
    </svg>
  ) : (
    <svg viewBox="-14 -14 28 28" aria-hidden="true" className={styles.symbol}>
      <circle className={styles.rally} r="9" />
      <path className={styles.rallyFlag} d="M-2 4V-5H4L2.5 -2.5 4 0H-2" />
    </svg>
  );
}
