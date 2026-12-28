import { Button } from '../../components/Button';
import { NotifyRow } from './NotifyRow';
import styles from './MissionDetailsPage.module.css';

interface DetailsHeadProps {
  readOnly: boolean;
  canSave: boolean;
  saving: boolean;
  /** Something was typed or chosen that is not saved yet. */
  changed: boolean;
  /** "בטל שינויים": back to the mission as saved. */
  onReset: () => void;
  notify: boolean;
  onNotify: (notify: boolean) => void;
}

/** The page's head: its title, whether there are unsaved changes, and, at the end, "עדכן את המחפשים בשטח", cancel and save. */
export function DetailsHead({ readOnly, canSave, saving, changed, onReset, notify, onNotify }: DetailsHeadProps) {
  return (
    <div className={styles.head}>
      <h1 className={styles.title}>פרטי מסע ונעדר</h1>
      {readOnly && <p className={styles.explain}>המסע הסתיים. הפרטים לקריאה בלבד.</p>}
      {!readOnly && (
        <>
          <span className={changed ? styles.unsaved : styles.hidden} role="status">
            {changed ? 'יש שינויים שלא נשמרו' : ''}
          </span>
          <span className={styles.headActions}>
            <NotifyRow notify={notify} onChange={onNotify} disabled={saving} />
            <Button onPress={onReset} isDisabled={!changed || saving}>
              בטל שינויים
            </Button>
            <Button type="submit" variant="primary" isDisabled={!canSave} className={styles.save}>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="m5 12 5 5 9-10" />
              </svg>
              {saving ? 'שומר…' : 'שמור שינויים'}
            </Button>
          </span>
        </>
      )}
    </div>
  );
}
