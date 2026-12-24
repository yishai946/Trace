import type { AppNotification } from '../../notifications/types';
import { Button } from '../../components/Button';
import styles from './NotificationToast.module.css';
import { POPUPS_ID } from './SkipToPopups';
import { Toast } from './Toast';

export { POPUPS_ID, SkipToPopups } from './SkipToPopups';

export interface NotificationToastProps {
  /** The popups to show, newest first. */
  toasts: AppNotification[];
  onOpen: (notification: AppNotification) => void;
  onDismiss: (id: string) => void;
  /** "+N נוספות" leads to the notifications page, where the others are. */
  onOpenPage: () => void;
  /** The phone: one line. */
  compact?: boolean;
}

/**
 * The popup of a new notification: one at a time, an urgent one before an info one, and a line that says how many
 * more wait. It stacks in the flow of the page, under the navigation or under the top bar, so it covers nothing (like
 * the SOS alert), and a short window cannot be filled by it. An urgent one stays until it is closed or opened; an info one closes itself.
 */
export function NotificationToast({ toasts, onOpen, onDismiss, onOpenPage, compact }: NotificationToastProps) {
  if (toasts.length === 0) return null;
  const ordered = [
    ...toasts.filter((n) => n.severity === 'critical'),
    ...toasts.filter((n) => n.severity !== 'critical'),
  ];
  const [first, ...more] = ordered;
  if (!first) return null;
  return (
    <div id={POPUPS_ID} className={styles.stack} role="group" aria-label="התראות חדשות" tabIndex={-1}>
      <Toast key={first.id} notification={first} compact={compact} onOpen={onOpen} onDismiss={onDismiss} />
      {more.length > 0 && (
        <Button size="sm" onPress={onOpenPage}>
          {more.length === 1 ? '+1 נוספת' : `+${more.length} נוספות`}
        </Button>
      )}
    </div>
  );
}
