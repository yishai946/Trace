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
 * The mission's and the missing person's fields: the two names side by side; age, disappearance date and time on one
 * row, each with its own label and the width of its content; the description and the other details below.
 */
export function PersonFields({ form, errors, readOnly, update, autoFocus }: PersonFieldsProps) {
  const ageError = useId();
  return (
    <>
      <div className={styles.pair}>
        <TextField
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
      </div>
      <div className={styles.when}>
        <div className={styles.whenRow}>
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
        {/* Under the row, not under the narrow age field, so the message reads in one line. */}
        {errors.age && (
          <p id={ageError} className={styles.error} role="alert">
            {errors.age}
          </p>
        )}
      </div>
      <TextField
        label="תיאור ולבוש"
        rows={3}
        isReadOnly={readOnly}
        value={form.description}
        onChange={(description) => update({ description })}
      />
      <TextField
        label="מידע רלוונטי"
        rows={3}
        isReadOnly={readOnly}
        value={form.additionalInfo}
        onChange={(additionalInfo) => update({ additionalInfo })}
      />
    </>
  );
}
