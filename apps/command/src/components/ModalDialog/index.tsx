import type { ReactNode } from 'react';
import { Dialog, Heading, Modal, ModalOverlay } from 'react-aria-components';
import styles from './ModalDialog.module.css';

interface ModalDialogProps {
  /** Open while mounted. Left out inside a `DialogTrigger`, which opens and closes it. */
  isOpen?: boolean;
  /** The heading, which also names the dialog. A dialog with a header of its own gives `label` instead. */
  title?: string;
  /** The accessible name, when it is not the title. */
  label?: string;
  role?: 'dialog' | 'alertdialog';
  /** `alert` is above every panel and other window, over a lighter scrim. */
  layer?: 'window' | 'alert';
  /** A press outside closes it. */
  isDismissable?: boolean;
  /** Escape does not close it either: only its own buttons do. */
  keepOnEscape?: boolean;
  onClose?: () => void;
  /** What differs in this window's frame and in its content's box. */
  modalClassName?: string;
  dialogClassName?: string;
  /** The content, or a function of the way to close the dialog. */
  children: ReactNode | ((close: () => void) => ReactNode);
}

const classes = (...names: (string | undefined)[]) => names.filter(Boolean).join(' ');

/** A modal window over the page: the scrim, the frame and, with `title`, the heading. */
export function ModalDialog({
  isOpen,
  title,
  label,
  role,
  layer = 'window',
  isDismissable = true,
  keepOnEscape = false,
  onClose,
  modalClassName,
  dialogClassName,
  children,
}: ModalDialogProps) {
  return (
    <ModalOverlay
      className={styles.overlay}
      data-layer={layer}
      isOpen={isOpen}
      isDismissable={isDismissable}
      isKeyboardDismissDisabled={keepOnEscape}
      onOpenChange={(open) => {
        if (!open) onClose?.();
      }}
    >
      <Modal className={classes(styles.modal, modalClassName)}>
        <Dialog role={role} className={classes(styles.dialog, dialogClassName)} aria-label={label}>
          {({ close }) => (
            <>
              {title && (
                <Heading slot="title" className={styles.title}>
                  {title}
                </Heading>
              )}
              {typeof children === 'function' ? children(close) : children}
            </>
          )}
        </Dialog>
      </Modal>
    </ModalOverlay>
  );
}
