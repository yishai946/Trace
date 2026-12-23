import type { MissionOverview } from '@trace/schemas';
import styles from './MissionsPage.module.css';

/** The searcher count and Coverage cells of a mission row; a dash while they are not read yet or not known. */
export function OverviewCells({ name, overview }: { name: string; overview: MissionOverview | undefined }) {
  return (
    <>
      <td className={styles.code}>{overview?.searcherCount ?? '—'}</td>
      <td>
        {overview?.coverage == null ? (
          <span className={styles.muted}>—</span>
        ) : (
          <span className={styles.coverage}>
            <span
              className={styles.meter}
              role="progressbar"
              aria-label={`כיסוי ${name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={overview.coverage}
            >
              <span className={styles.meterFill} style={{ inlineSize: `${overview.coverage}%` }} />
            </span>
            <span className={styles.code}>{overview.coverage}%</span>
          </span>
        )}
      </td>
    </>
  );
}
