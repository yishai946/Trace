import type { AppNotification } from '../../notifications/types';
import styles from './NotificationToast.module.css';
import { Toast } from './Toast';

/** How many popups show at once; the others wait behind them and are on the notifications page. */
export const MAX_TOASTS = 3;

export interface NotificationToastProps {
  /** The popups to show, newest first. */
  toasts: AppNotification[];
  onOpen: (notification: AppNotification) => void;
  onDismiss: (id: string) => void;
  /** The phone: one line each, and only the newest. */
  compact?: boolean;
}

/**
 * The popups of new notifications. They stack in the flow of the page, under the navigation or under the top bar, so
 * they cover nothing (like the SOS alert). A critical one stays until it is closed or opened; an info one closes itself.
 */
export function NotificationToast({ toasts, onOpen, onDismiss, compact }: NotificationToastProps) {
  if (toasts.length === 0) return null;
  return (
    <div className={styles.stack}>
      {toasts.slice(0, compact ? 1 : MAX_TOASTS).map((n) => (
        <Toast key={n.id} notification={n} compact={compact} onOpen={onOpen} onDismiss={onDismiss} />
      ))}
    </div>
  );
}
