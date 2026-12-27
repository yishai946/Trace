import { useAdminCommanders } from '../../admin/adminQueries';
import { SelectField } from '../../components/SelectField';
import styles from './NewMissionPage.module.css';

interface AssignCommanderProps {
  value: string;
  onChange: (commanderId: string) => void;
}

/** The commander who will run the mission, picked by the admin who creates it (UC-C02). */
export function AssignCommander({ value, onChange }: AssignCommanderProps) {
  const commanders = useAdminCommanders();
  const options = (commanders.data ?? []).map((c) => ({ id: c.id, label: `${c.name} (${c.activeMissions} פעילים)` }));
  const empty = commanders.isSuccess && options.length === 0;
  return (
    <fieldset className={styles.group}>
      <legend className={styles.sectionTitle}>מנהל המסע</legend>
      <SelectField
        label="מי מנהל את המסע (חובה)"
        value={value}
        onChange={onChange}
        options={options}
        noneLabel="בחרו מנהל מסע"
        description={empty ? 'אין עדיין מנהלי מסע. צרו חשבון מנהל מסע לפני פתיחת מסע.' : undefined}
      />
      {commanders.isError && (
        <p className={styles.fieldError} role="alert">
          לא ניתן לטעון את רשימת מנהלי המסע.
        </p>
      )}
    </fieldset>
  );
}
