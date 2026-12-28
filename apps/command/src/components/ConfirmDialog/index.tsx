import type { ReactNode } from 'react';
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import { Button, type ButtonVariant } from '../Button';
import styles from './ConfirmDialog.module.css';

interface ConfirmDialogProps {
  /** The question, as the dialog's name. */
  title: string;
  /** What confirming does, and what cannot be undone. */
  children: ReactNode;
  confirmLabel: string;
  confirmVariant?: ButtonVariant;
  confirmDisabled?: boolean;
  backLabel: string;
  onConfirm: () => void;
  /** The way back, also by Escape or a press outside. */
  onBack: () => void;
}

/** Asked before a step that cannot be undone. Open while mounted; the focus starts on the way back. */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  confirmVariant = 'primary',
  confirmDisabled = false,
  backLabel,
  onConfirm,
  onBack,
}: ConfirmDialogProps) {
  return (
    <ModalOverlay className={styles.overlay} isOpen isDismissable onOpenChange={(open) => !open && onBack()}>
      <Modal className={styles.modal}>
        <Dialog role="alertdialog" className={styles.dialog}>
          <Heading slot="title" className={styles.title}>
            {title}
          </Heading>
          <p className={styles.hint}>{children}</p>
          <div className={styles.actions}>
            <Button variant={confirmVariant} isDisabled={confirmDisabled} onPress={onConfirm}>
              {confirmLabel}
            </Button>
            <Button autoFocus onPress={onBack}>
              {backLabel}
            </Button>
          </div>
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
