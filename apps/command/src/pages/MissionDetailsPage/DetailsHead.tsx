import type { MissionStatus } from '@trace/domain';
import { Button } from '../../components/Button';
import { MissionStatusBadge } from '../../mission/MissionStatusBadge';
import styles from './MissionDetailsPage.module.css';

interface DetailsHeadProps {
  status: MissionStatus;
  readOnly: boolean;
  canSave: boolean;
  saving: boolean;
  /** Something was typed or chosen that is not saved yet. */
  changed: boolean;
  /** "בטל שינויים": back to the mission as saved. */
  onReset: () => void;
}

/** The page's head: its title with the mission's state, what saving does, whether there are unsaved changes, cancel and save. */
export function DetailsHead({ status, readOnly, canSave, saving, changed, onReset }: DetailsHeadProps) {
  return (
    <div className={styles.head}>
      <div className={styles.headText}>
        <h1 className={styles.title}>
          פרטי מסע ונעדר <MissionStatusBadge status={status} />
        </h1>
        <p className={styles.explain}>
          {readOnly
            ? 'המסע הסתיים. הפרטים לקריאה בלבד.'
            : 'השינויים נשמרים ונשלחים לאפליקציית השטח, ואפשר לבחור אם להתריע למחפשים.'}
        </p>
      </div>
      {!readOnly && (
        <>
          <span className={changed ? styles.unsaved : styles.hidden} role="status">
            {changed ? 'יש שינויים שלא נשמרו' : ''}
          </span>
          <span className={styles.headActions}>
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
