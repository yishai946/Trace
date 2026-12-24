import { Button } from '../../components/Button';
import styles from './MissionControlPanel.module.css';

interface DialogEndButtonsProps {
  /** "כן, הנעדר אותר" or "כן, הפסק חיפוש": the dialog is the confirmation, so its button ends the mission. */
  confirmLabel: string;
  /** Stopping the search: the confirming button carries the danger colour of a final, destructive action. */
  danger?: boolean;
  busy: boolean;
  offline: boolean;
  /** Names of the searchers who have not ended their activity: the end ends it first (decision 102). */
  inField?: string[];
  onBack: () => void;
}

/** The end of an ending dialog in the mission details: what else the end does, the confirming button and "חזרה". */
export function DialogEndButtons({ confirmLabel, danger, busy, offline, inField = [], onBack }: DialogEndButtonsProps) {
  return (
    <>
      {inField.length > 0 && (
        <p className={styles.hint}>
          {`אי אפשר לסיים כל עוד יש מחפשים בשטח: ${inField.join(', ')}. האישור יסיים קודם את הפעילות שלהם.`}
        </p>
      )}
      <span className={styles.dialogActions}>
        {/* A submit, so a missing place or reason is marked instead of ending. */}
        <Button type="submit" variant={danger ? 'danger' : 'primary'} isDisabled={busy || offline}>
          {busy ? 'מסיים…' : confirmLabel}
        </Button>
        <Button onPress={onBack}>חזרה</Button>
      </span>
    </>
  );
}
