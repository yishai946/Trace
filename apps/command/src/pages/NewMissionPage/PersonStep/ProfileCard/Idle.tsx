import { Button } from '../../../../components/Button';
import type { ProfileFormFields } from '../../../../mission/missingPersonForm';
import { ManualCategory } from './ManualCategory';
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
      {failed && <ManualCategory value={profile.lpbCategory} onChange={(lpbCategory) => onChange({ lpbCategory })} />}
      <p className={styles.meta}>עד 6 שאלות קצרות</p>
      <div className={styles.row}>
        <Button variant="primary" isDisabled={pending} onPress={onStart}>
          {failed ? 'ניסיון חוזר' : 'התחלת שאלון'}
        </Button>
      </div>
    </>
  );
}
