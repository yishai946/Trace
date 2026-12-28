import type { ReactNode } from 'react';
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import styles from './ModalDialog.module.css';

interface ModalDialogProps {
  /** The dialog's heading, which also names it. */
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** An open modal dialog over the page; Escape and a press outside close it. */
export function ModalDialog({ title, onClose, children }: ModalDialogProps) {
  return (
    <ModalOverlay
      className={styles.overlay}
      isDismissable
      isOpen
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <Modal className={styles.modal}>
        <Dialog className={styles.dialog}>
          <Heading slot="title" className={styles.title}>
            {title}
          </Heading>
          {children}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
