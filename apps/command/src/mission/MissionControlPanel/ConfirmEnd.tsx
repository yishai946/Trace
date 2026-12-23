import { Dialog, DialogTrigger, Heading, Popover } from 'react-aria-components';
import { Button } from '../../components/Button';
import styles from './MissionControlPanel.module.css';

interface ConfirmEndProps {
  /** The button that opens the confirmation. */
  label: string;
  question: string;
  busy: boolean;
  offline: boolean;
  /** Names of the searchers who have not ended their activity: the mission cannot end before they do (decision 102). */
  inField?: string[];
  onConfirm: () => void;
  /** Stopping the search, not finding the person: the trigger carries the warning colour. */
  warning?: boolean;
}

/** An end of the mission, confirmed in a popover first: it reaches every searcher and cannot be undone (UC-C16, C17). */
export function ConfirmEnd({
  label,
  question,
  busy,
  offline,
  inField = [],
  onConfirm,
  warning = false,
}: ConfirmEndProps) {
  return (
    <DialogTrigger>
      <Button
        variant={warning ? undefined : 'primary'}
        className={warning ? styles.stopButton : undefined}
        isDisabled={busy || offline}
      >
        {busy ? 'מסיים…' : label}
      </Button>
      <Popover className={styles.popover} placement="top">
        <Dialog className={styles.confirm} aria-label="אישור סיום המסע">
          {({ close }) => (
            <>
              <Heading slot="title" className={styles.confirmTitle}>
                {question}
              </Heading>
              <p className={styles.hint}>
                המסע יסתיים וישמר לקריאה בלבד.
                {inField.length > 0 &&
                  ` אי אפשר לסיים כל עוד יש מחפשים בשטח: ${inField.join(', ')}. האישור יסיים קודם את הפעילות שלהם.`}
              </p>
              <span className={styles.actions}>
                <Button size="sm" onPress={close}>
                  ביטול
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  onPress={() => {
                    close();
                    onConfirm();
                  }}
                >
                  {inField.length > 0 ? 'סיים פעילות ואת המסע' : 'אשר וסיים מסע'}
                </Button>
              </span>
            </>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
