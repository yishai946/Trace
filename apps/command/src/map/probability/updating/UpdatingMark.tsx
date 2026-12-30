import styles from './updating.module.css';

/** The small sign that something is being calculated from the probability map, also when its cells are out of view. */
export function UpdatingMark({ label = 'מחשב מפה מעודכנת' }: { label?: string }) {
  return (
    <div className={styles.mark} role="status">
      <span className={styles.hex} aria-hidden="true" />
      <span className={styles.hex} aria-hidden="true" />
      <span className={styles.hex} aria-hidden="true" />
      <span className={styles.visuallyHidden}>{label}</span>
    </div>
  );
}
