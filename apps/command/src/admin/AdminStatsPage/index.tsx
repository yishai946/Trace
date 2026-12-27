import type { AdminStatsQuery } from '@trace/schemas';
import { useState } from 'react';
import { ListState } from '../../components/ListState';
import { useAdminStats } from '../adminQueries';
import { StatsBody } from './StatsBody';
import styles from './AdminStatsPage.module.css';

/** `YYYY-MM-DD` day inputs as the moments the API takes: the start of the first day, the end of the last. */
const toQuery = (from: string, to: string): Partial<AdminStatsQuery> => ({
  from: from ? `${from}T00:00:00.000Z` : undefined,
  to: to ? `${to}T23:59:59.999Z` : undefined,
});

/** Summary numbers of the missions opened in a date range: counts and averages only (UC-C30, decision 121). */
export function AdminStatsPage() {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const stats = useAdminStats(toQuery(from, to));
  return (
    <section className={styles.page} aria-label="סטטיסטיקות">
      <h1 className={styles.title}>סטטיסטיקות</h1>
      <div className={styles.filters} role="group" aria-label="טווח תאריכים">
        <label className={styles.field}>
          נפתח מתאריך
          <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className={styles.field}>
          עד תאריך
          <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>
      <ListState
        items={stats.data ? [stats.data] : undefined}
        loadFailed={stats.isError}
        onRetry={() => void stats.refetch()}
        className={styles.notice}
        text={{ failed: 'לא ניתן לטעון סטטיסטיקות.', loading: 'טוען…', empty: '' }}
      >
        {([data]) => (data ? <StatsBody stats={data} /> : null)}
      </ListState>
    </section>
  );
}
