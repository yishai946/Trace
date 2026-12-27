import styles from './AdminStatsPage.module.css';

export interface Bar {
  label: string;
  value: number;
}

interface BarsProps {
  title: string;
  bars: readonly Bar[];
  empty?: string;
}

/** Horizontal bars, each as wide as its share of the largest; the number is written beside it, so the bar is only a hint. */
export function Bars({ title, bars, empty }: BarsProps) {
  const max = Math.max(1, ...bars.map((bar) => bar.value));
  return (
    <section className={styles.chart} aria-label={title}>
      <h2 className={styles.chartTitle}>{title}</h2>
      {bars.length === 0 && empty ? (
        <p className={styles.notice}>{empty}</p>
      ) : (
        <ul className={styles.bars}>
          {bars.map((bar) => (
            <li key={bar.label} className={styles.barRow}>
              <span>{bar.label}</span>
              <progress className={styles.bar} max={max} value={bar.value} aria-label={bar.label} />
              <span className={styles.barValue}>{bar.value}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
