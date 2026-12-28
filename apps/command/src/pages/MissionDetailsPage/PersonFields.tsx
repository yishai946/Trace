import { useId } from 'react';
import { DateTimeField } from '../../components/DateTimeField';
import { TextField } from '../../components/TextField';
import type { DetailsErrors, MissionDetailsForm } from './missionDetailsForm';
import styles from './MissionDetailsPage.module.css';

interface PersonFieldsProps {
  form: MissionDetailsForm;
  errors: DetailsErrors;
  readOnly: boolean;
  update: (changes: Partial<MissionDetailsForm>) => void;
  /** The mission name takes focus when the page opens. */
  autoFocus: boolean;
}

/**
 * The mission's and the missing person's short fields, each as wide as its content: the mission name, the person's
 * name with the age beside it, then the disappearance date and time.
 */
export function PersonFields({ form, errors, readOnly, update, autoFocus }: PersonFieldsProps) {
  const ageError = useId();
  return (
    <div className={styles.personGrid}>
      <TextField
        className={styles.span}
        label="שם המסע"
        autoFocus={autoFocus}
        isReadOnly={readOnly}
        value={form.name}
        onChange={(name) => update({ name })}
        isInvalid={!!errors.name}
        errorMessage={errors.name}
      />
      <TextField
        label="שם הנעדר"
        isReadOnly={readOnly}
        value={form.personName}
        onChange={(personName) => update({ personName })}
      />
      <TextField
        className={styles.age}
        label="גיל"
        ltr
        inputMode="numeric"
        isReadOnly={readOnly}
        value={form.age}
        onChange={(age) => update({ age })}
        isInvalid={!!errors.age}
        aria-describedby={errors.age ? ageError : undefined}
      />
      {/* Under the row, not under the narrow age field, so the message reads in one line. */}
      {errors.age && (
        <p id={ageError} className={`${styles.error} ${styles.span}`} role="alert">
          {errors.age}
        </p>
      )}
      <div className={`${styles.when} ${styles.span}`}>
        <DateTimeField
          label="תאריך היעלמות"
          timeLabel="שעה"
          isReadOnly={readOnly}
          value={form.disappearedAt}
          onChange={(disappearedAt) => update({ disappearedAt })}
          keepHalf
          isInvalid={!!errors.disappearedAt}
          errorMessage={errors.disappearedAt}
        />
      </div>
    </div>
  );
}
