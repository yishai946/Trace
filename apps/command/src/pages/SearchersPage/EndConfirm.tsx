import type { Participant } from '@trace/schemas';
import { Dialog, Heading, Popover } from 'react-aria-components';
import styles from './SearchersPage.module.css';
import { Button } from '../../components/Button';

/** The confirmation of "סיים השתתפות…" (UC-C18), anchored to the row's actions button: the searcher leaves the activity. */
export function EndConfirm({
  participant,
  triggerRef,
  isOpen,
  onOpenChange,
  onEnd,
}: {
  participant: Participant;
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onEnd?: (participantId: string) => void;
}) {
  return (
    <Popover
      className={styles.popover}
      placement="bottom end"
      triggerRef={triggerRef}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
    >
      <Dialog className={styles.confirm} aria-label={`אישור סיום השתתפות של ${participant.name}`}>
        {() => (
          <>
            <Heading slot="title" className={styles.confirmTitle}>
              לסיים את ההשתתפות של {participant.name}?
            </Heading>
            <p className={styles.meta}>המשימה הפעילה תסתיים והשטח שכיסה יישמר. המחפש יוכל להצטרף שוב.</p>
            <span className={styles.actions}>
              <Button size="sm" onPress={() => onOpenChange(false)}>
                ביטול
              </Button>
              <Button
                size="sm"
                variant="danger"
                onPress={() => {
                  onEnd?.(participant.id);
                  onOpenChange(false);
                }}
              >
                סיים השתתפות
              </Button>
            </span>
          </>
        )}
      </Dialog>
    </Popover>
  );
}
