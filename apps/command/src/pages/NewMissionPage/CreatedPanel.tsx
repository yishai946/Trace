import { Button } from '../../components/Button';
import { CheckIcon } from '../../components/icons';
import styles from './NewMissionPage.module.css';

interface CreatedPanelProps {
  name: string;
  joinCode: string;
  commanderName: string;
  photoFailed: boolean;
  onDone: () => void;
}

/** The mission is open: its join code, who runs it, and the one way on (UC-C02). The admin does not see the person's details again (decision 119). */
export function CreatedPanel({ name, joinCode, commanderName, photoFailed, onDone }: CreatedPanelProps) {
  return (
    <>
      <div className={styles.body}>
        <div className={styles.done}>
          <span className={styles.doneMark}>
            <CheckIcon />
          </span>
          <div>
            <h3 className={styles.sectionTitle}>המסע נפתח</h3>
            <p className={styles.meta}>
              {name} פעיל.{commanderName ? ` ${commanderName} משובץ למסע.` : ''}
            </p>
          </div>
          <div>
            <p className={styles.meta}>קוד הצטרפות למחפשים</p>
            <div className={styles.code}>{joinCode}</div>
          </div>
          {photoFailed && (
            <p className={styles.error} role="alert">
              התמונה לא נשלחה. מנהל המסע יוכל להוסיף אותה.
            </p>
          )}
          <p className={styles.meta}>פרטי הנעדר והתמונה לא יוצגו לכם יותר.</p>
        </div>
      </div>
      <div className={styles.foot}>
        <Button size="lg" variant="primary" onPress={onDone}>
          חזרה לרשימת המסעות
        </Button>
      </div>
    </>
  );
}
