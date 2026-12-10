import { Button } from '../../components/Button';
import styles from './MissionDetailsPage.module.css';

interface DetailsHeadProps {
  readOnly: boolean;
  canSave: boolean;
  saving: boolean;
  /** Something was typed or chosen that is not saved yet. */
  changed: boolean;
  onClose: () => void;
}

/** The title of the details panel, whether it holds unsaved changes, and its actions: cancel and save. */
export function DetailsHead({ readOnly, canSave, saving, changed, onClose }: DetailsHeadProps) {
  return (
    <div className={styles.head}>
      <h2 className={styles.title}>פרטי מסע ונעדר</h2>
      {!readOnly && (
        <span className={changed ? styles.unsaved : styles.hidden} role="status">
          {changed ? 'יש שינויים שלא נשמרו' : ''}
        </span>
      )}
      <Button onPress={onClose}>בטל</Button>
      {!readOnly && (
        <Button type="submit" variant="primary" isDisabled={!canSave}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m5 12 5 5 9-10" />
          </svg>
          {saving ? 'שומר…' : 'שמור שינויים'}
        </Button>
      )}
    </div>
  );
}
