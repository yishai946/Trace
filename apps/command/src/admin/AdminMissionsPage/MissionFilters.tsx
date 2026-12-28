import { MISSION_STATUSES, type MissionStatus } from '@trace/domain';
import { useAdminCommanders } from '../adminQueries';
import { MISSION_STATUS_LABELS } from '../../mission/missionStatus';
import styles from './AdminMissionsPage.module.css';

export interface Filters {
  status: MissionStatus | '';
  commanderId: string;
  /** `YYYY-MM-DD`, or empty. */
  from: string;
  to: string;
}

const STATUSES = MISSION_STATUSES;

/** The list's filters: state, commander and the day range in which a mission was opened. */
export function MissionFilters({ filters, onChange }: { filters: Filters; onChange: (filters: Filters) => void }) {
  const commanders = useAdminCommanders();
  return (
    <div className={styles.filters} role="group" aria-label="סינון">
      <label className={styles.field}>
        מצב
        <select
          value={filters.status}
          onChange={(e) => {
            const found = STATUSES.find((status) => status === e.target.value);
            onChange({ ...filters, status: found ?? '' });
          }}
        >
          <option value="">הכול</option>
          {STATUSES.map((status) => (
            <option key={status} value={status}>
              {MISSION_STATUS_LABELS[status].label}
            </option>
          ))}
        </select>
      </label>
      <label className={styles.field}>
        מנהל מסע
        <select value={filters.commanderId} onChange={(e) => onChange({ ...filters, commanderId: e.target.value })}>
          <option value="">הכול</option>
          {commanders.data?.map((commander) => (
            <option key={commander.id} value={commander.id}>
              {commander.name}
            </option>
          ))}
        </select>
      </label>
      {commanders.isError && (
        <p className={styles.error} role="alert">
          לא ניתן לטעון את מנהלי המסע, ולכן אי אפשר לסנן לפיהם.
        </p>
      )}
      <label className={styles.field}>
        נפתח מתאריך
        <input type="date" value={filters.from} onChange={(e) => onChange({ ...filters, from: e.target.value })} />
      </label>
      <label className={styles.field}>
        עד תאריך
        <input type="date" value={filters.to} onChange={(e) => onChange({ ...filters, to: e.target.value })} />
      </label>
    </div>
  );
}
