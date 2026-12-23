import type { ReactNode } from 'react';
import { Dialog, DialogTrigger, Popover } from 'react-aria-components';
import { Button, type ButtonVariant } from '../../../components/Button';
import { Tip } from '../../../components/Tip';
import styles from './RowActions.module.css';

interface ConfirmPopoverProps {
  /** The icon button's name and tooltip. */
  label: string;
  /** The question's name, for screen readers. */
  title: string;
  icon: ReactNode;
  className?: string;
  disabled: boolean;
  /** The confirming button, or null when the action is blocked and the popover only explains why. */
  confirm: { label: string; variant: ButtonVariant; onConfirm: () => void } | null;
  /** What the commander should know before confirming. */
  children: ReactNode;
}

/** An icon button that asks first: a popover beside it with the question, Cancel and the confirming button. */
export function ConfirmPopover({ label, title, icon, className, disabled, confirm, children }: ConfirmPopoverProps) {
  return (
    <DialogTrigger>
      <Tip label={label}>
        <Button variant="icon" className={className} aria-label={label} isDisabled={disabled}>
          {icon}
        </Button>
      </Tip>
      <Popover className={styles.popover} placement="bottom end">
        <Dialog className={styles.confirm} aria-label={title}>
          {({ close }) => (
            <>
              {children}
              <div className={styles.buttons}>
                <Button size="sm" onPress={close} autoFocus>
                  {confirm ? 'בטל' : 'סגור'}
                </Button>
                {confirm && (
                  <Button
                    size="sm"
                    variant={confirm.variant}
                    isDisabled={disabled}
                    onPress={() => {
                      close();
                      confirm.onConfirm();
                    }}
                  >
                    {confirm.label}
                  </Button>
                )}
              </div>
            </>
          )}
        </Dialog>
      </Popover>
    </DialogTrigger>
  );
}
