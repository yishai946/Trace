import { lpbCategory } from '@trace/domain';
import { formatCoordinate, type NewMissionForm } from '../newMissionForm';
import type { StepNumber } from '../useNewMissionForm';
import styles from './OpenStep.module.css';

interface SummaryProps {
  form: NewMissionForm;
  photo: File | null;
  onEdit: (step: StepNumber) => void;
}

const place = (point: NewMissionForm['lkp']) =>
  point ? `${formatCoordinate(point[1])}, ${formatCoordinate(point[0])}` : 'לא הוגדרה';

/** What will be opened, with a way back to the step that holds each part. */
export function Summary({ form, photo, onEdit }: SummaryProps) {
  const category = lpbCategory(form.lpbCategory)?.nameHe;
  const rows: { label: string; value: string; step: StepNumber }[] = [
    {
      label: 'נראה לאחרונה',
      value: `${place(form.lkp)}${form.lkpObservedAt ? ` · ${form.lkpObservedAt.slice(11, 16)}` : ''}`,
      step: 1,
    },
    { label: 'נקודת כינוס', value: place(form.rally), step: 1 },
    {
      label: 'הנעדר',
      value:
        [form.personName.trim(), form.age && `גיל ${form.age}`, photo && 'עם תמונה'].filter(Boolean).join(' · ') ||
        'לא הוזן',
      step: 2,
    },
    { label: 'פרופיל', value: category ?? 'לא נקבע', step: 2 },
  ];
  return (
    <section className={styles.section} aria-label="סיכום">
      <h3 className={styles.title}>סיכום</h3>
      <dl className={styles.summary}>
        {rows.map((row) => (
          <div key={row.label} className={styles.row}>
            <dt>{row.label}</dt>
            <dd dir="auto">{row.value}</dd>
            <button type="button" className={styles.edit} onClick={() => onEdit(row.step)}>
              עריכה
            </button>
          </div>
        ))}
      </dl>
    </section>
  );
}
