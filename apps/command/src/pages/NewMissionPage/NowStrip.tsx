import type { ReactNode } from 'react';
import styles from './NewMissionPage.module.css';

/** The line at the head of every step: what to do now (Trace Console Badge "עכשיו" and one sentence). */
export function NowStrip({ children, detail }: { children: ReactNode; detail?: string }) {
  return (
    <div className={styles.now}>
      <span className={styles.nowBadge}>עכשיו</span>
      <p className={styles.nowText}>
        {children}
        {detail && <small className={styles.nowDetail}>{detail}</small>}
      </p>
    </div>
  );
}
