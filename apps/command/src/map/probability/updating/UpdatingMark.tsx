import styles from './updating.module.css';

/** The small sign that a newer probability map is being made, also when its cells are out of view. */
export function UpdatingMark() {
  return (
    <div className={styles.mark} role="status">
      <span className={styles.hex} aria-hidden="true" />
      <span className={styles.hex} aria-hidden="true" />
      <span className={styles.hex} aria-hidden="true" />
      <span className={styles.visuallyHidden}>מחשב מפה מעודכנת</span>
    </div>
  );
}
