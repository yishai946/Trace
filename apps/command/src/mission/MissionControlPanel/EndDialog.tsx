import type { ReactNode } from 'react';
import { Dialog, DialogTrigger, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { Button } from '../../components/Button';
import styles from './MissionControlPanel.module.css';

interface EndDialogProps {
  /** The button that opens the dialog, ending in "…". */
  label: string;
  /** The dialog's question, which names it. */
  question: string;
  /** Stopping the search: the button carries the danger look, so it does not read as "הנעדר אותר". */
  danger?: boolean;
  isDisabled: boolean;
  /** The form of this end; it gets the dialog's close for its "חזרה". */
  children: (close: () => void) => ReactNode;
}

/**
 * One way to end the mission from the details page: a button that opens a modal dialog asking for what the end needs
 * and confirming it there (UC-C16, UC-C17). Once the mission ends the panel shows the end instead, which closes it.
 */
export function EndDialog({ label, question, danger, isDisabled, children }: EndDialogProps) {
  return (
    <DialogTrigger>
      <Button variant={danger ? 'danger-outline' : undefined} isDisabled={isDisabled} className={styles.endButton}>
        {label}
      </Button>
      <ModalOverlay className={styles.overlay} isDismissable>
        <Modal className={styles.modal}>
          <Dialog className={styles.endDialog}>
            {({ close }) => (
              <>
                <Heading slot="title" className={styles.endDialogTitle}>
                  {question}
                </Heading>
                {children(close)}
              </>
            )}
          </Dialog>
        </Modal>
      </ModalOverlay>
    </DialogTrigger>
  );
}
