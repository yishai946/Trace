import type { ProbabilityInfo } from './info';
import styles from './probability.module.css';

/** What is wrong with the probability map, or going on with it: why there is none, a calculation, a stale or offline map. */
export function ProbabilityNotices({ info }: { info: ProbabilityInfo }) {
  if (info.notices.length === 0) return null;
  return (
    <ul className={styles.notices} aria-label="מצב מפת ההסתברות">
      {info.notices.map((notice) => (
        <li key={notice.text} className={styles.notice} data-kind={notice.kind} role="status">
          {notice.text}
        </li>
      ))}
    </ul>
  );
}
