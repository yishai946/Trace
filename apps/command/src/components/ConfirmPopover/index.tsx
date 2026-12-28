import { Dialog, Heading, Popover } from 'react-aria-components';
import styles from './ConfirmPopover.module.css';
import { Button } from '../Button';

export interface ConfirmPopoverProps {
  /** The button the popover is anchored to. */
  triggerRef: React.RefObject<HTMLButtonElement | null>;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  title: string;
  /** What the action ends, in a line. */
  detail: string;
  action: string;
  onConfirm: () => void;
}

/** A destructive action's confirmation, anchored to the button that asked for it. */
export function ConfirmPopover({
  triggerRef,
  isOpen,
  onOpenChange,
  label,
  title,
  detail,
  action,
  onConfirm,
}: ConfirmPopoverProps) {
  return (
    <Popover
      className={styles.popover}
      placement="bottom end"
      triggerRef={triggerRef}
      isOpen={isOpen}
      onOpenChange={onOpenChange}
    >
      <Dialog className={styles.confirm} aria-label={label}>
        <Heading slot="title" className={styles.title}>
          {title}
        </Heading>
        <p className={styles.detail}>{detail}</p>
        <span className={styles.actions}>
          <Button size="sm" onPress={() => onOpenChange(false)}>
            ביטול
          </Button>
          <Button
            size="sm"
            variant="danger"
            onPress={() => {
              onConfirm();
              onOpenChange(false);
            }}
          >
            {action}
          </Button>
        </span>
      </Dialog>
    </Popover>
  );
}
