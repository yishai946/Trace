import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { Button } from '../../components/Button';
import { sendLabel } from '../messageView';
import styles from './ComposeMessage.module.css';

interface CriticalConfirmProps {
  /** How many searchers will get the message. */
  count: number;
  disabled: boolean;
  onConfirm: () => void;
  onBack: () => void;
}

/** Asked before a critical message goes out: every recipient must acknowledge it (decision 27). */
export function CriticalConfirm({ count, disabled, onConfirm, onBack }: CriticalConfirmProps) {
  return (
    <ModalOverlay className={styles.overlay} isOpen isDismissable onOpenChange={(open) => !open && onBack()}>
      <Modal className={styles.modal}>
        <Dialog role="alertdialog" className={styles.dialog}>
          <Heading slot="title" className={styles.title}>
            לשלוח הודעה קריטית?
          </Heading>
          <p className={styles.hint}>כל נמען יידרש לאשר שקרא. אי אפשר לבטל הודעה שנשלחה.</p>
          <div className={styles.actions}>
            <Button variant="primary" isDisabled={disabled} onPress={onConfirm}>
              {sendLabel(count)}
            </Button>
            <Button autoFocus onPress={onBack}>
              חזרה
            </Button>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
