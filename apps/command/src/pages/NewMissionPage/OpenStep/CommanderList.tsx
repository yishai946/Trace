import type { AdminCommander } from '@trace/schemas';
import styles from './OpenStep.module.css';

interface CommanderListProps {
  commanders: readonly AdminCommander[];
  loading: boolean;
  failed: boolean;
  value: string;
  onChange: (commanderId: string) => void;
}

/** The commanders to choose from, one row each, with whether they have a mission open now (UC-C02). */
export function CommanderList({ commanders, loading, failed, value, onChange }: CommanderListProps) {
  if (failed) {
    return (
      <p className={styles.error} role="alert">
        לא ניתן לטעון את רשימת מנהלי המסע.
      </p>
    );
  }
  if (loading) return <p className={styles.meta}>טוען מנהלי מסע…</p>;
  if (commanders.length === 0) {
    return <p className={styles.meta}>אין עדיין מנהלי מסע. צרו חשבון מנהל מסע לפני פתיחת מסע.</p>;
  }
  return (
    <div className={styles.list} role="radiogroup" aria-label="מנהל המסע">
      {commanders.map((commander) => {
        const selected = commander.id === value;
        return (
          <button
            key={commander.id}
            type="button"
            role="radio"
            aria-checked={selected}
            className={styles.commander}
            data-selected={selected || undefined}
            onClick={() => onChange(commander.id)}
          >
            <span className={styles.radio} aria-hidden="true" />
            <span className={styles.commanderName}>{commander.name}</span>
            <span className={styles.badge} data-tone={commander.activeMissions > 0 ? 'warn' : 'ok'}>
              {commander.activeMissions > 0 ? `${commander.activeMissions} במסע פעיל` : 'פנוי'}
            </span>
          </button>
        );
      })}
    </div>
  );
}
