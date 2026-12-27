import { Button } from '../../../../components/Button';
import { ComboField } from '../../../../components/SelectField/ComboField';
import { CATEGORY_OPTIONS } from '../../../../mission/categoryOptions';
import type { ProfileFormFields } from '../../../../mission/missingPersonForm';
import styles from './ProfileCard.module.css';

interface IdleProps {
  profile: ProfileFormFields;
  /** The questionnaire could not run: the category can be chosen by hand. */
  failed: boolean;
  pending: boolean;
  onChange: (changes: Partial<ProfileFormFields>) => void;
  onStart: () => void;
}

/** Before the questionnaire: start it, or after a failure, try again or choose the category by hand. */
export function Idle({ profile, failed, pending, onChange, onStart }: IdleProps) {
  return (
    <>
      {failed && (
        <ComboField
          label="קטגוריה (ידני)"
          value={profile.lpbCategory}
          onChange={(lpbCategory) => onChange({ lpbCategory })}
          options={CATEGORY_OPTIONS}
          noneLabel="לא ידוע"
        />
      )}
      <p className={styles.meta}>עד 6 שאלות קצרות</p>
      <div className={styles.row}>
        <Button variant="primary" isDisabled={pending} onPress={onStart}>
          {failed ? 'ניסיון חוזר' : 'התחלת שאלון'}
        </Button>
      </div>
    </>
  );
}
