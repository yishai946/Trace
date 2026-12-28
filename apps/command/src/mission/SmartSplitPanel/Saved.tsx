import { Button } from '../../components/Button';
import styles from './SmartSplitPanel.module.css';

interface SavedProps {
  count: number;
  busy: boolean;
  onUndo: () => void;
  onClose: () => void;
}

/** After saving: how many areas the split created, with the way to take all of them back. */
export function Saved({ count, busy, onUndo, onClose }: SavedProps) {
  return (
    <>
      <p role="status" className={styles.note}>
        {count === 1 ? 'נשמר אזור אחד.' : `נשמרו ${count} אזורים.`}
      </p>
      <div className={styles.actions}>
        <Button variant="secondary" isDisabled={busy} onPress={onUndo}>
          ביטול היצירה
        </Button>
        <Button variant="primary" isDisabled={busy} onPress={onClose}>
          סגירה
        </Button>
      </div>
    </>
  );
}
