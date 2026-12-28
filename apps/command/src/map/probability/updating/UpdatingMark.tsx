import styles from './updating.module.css';

/** The small sign that a newer probability map is being made, also when its cells are out of view. */
export function UpdatingMark() {
  return (
    <div className={styles.mark} role="status" aria-label="מחשב מפה מעודכנת">
      <span className={styles.hex} />
      <span className={styles.hex} />
      <span className={styles.hex} />
    </div>
  );
}
