import { Button } from '../../components/Button';
import { focusBell } from '../../components/NotificationBell';
import type { AppNotification } from '../../notifications/types';
import styles from './NotificationToast.module.css';
import { useAutoDismiss } from './useAutoDismiss';

/** An info popup closes itself after this long. */
export const INFO_TOAST_MS = 6000;

interface ToastProps {
  notification: AppNotification;
  compact?: boolean;
  onOpen: (notification: AppNotification) => void;
  onDismiss: (id: string) => void;
}

/** One popup: a critical one is an alert and stays; an info one is a status and goes after a few seconds unless the pointer or focus is on it. */
export function Toast({ notification: n, compact, onOpen, onDismiss }: ToastProps) {
  const critical = n.severity === 'critical';
  const hold = useAutoDismiss(critical ? null : INFO_TOAST_MS, () => onDismiss(n.id));
  return (
    <section
      className={styles.toast}
      data-severity={n.severity}
      data-compact={compact || undefined}
      role={critical ? 'alert' : 'status'}
      aria-label={critical ? 'התראה קריטית' : 'התראה חדשה'}
      {...hold}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        onDismiss(n.id);
        // The popup is gone with the focus in it: the bell is where notifications are.
        focusBell();
      }}
    >
      <div className={styles.text}>
        <b>{n.title}</b>
        <span className={styles.detail}>{n.detail}</span>
      </div>
      <div className={styles.actions}>
        <Button size="sm" variant={critical ? 'danger' : undefined} onPress={() => onOpen(n)}>
          פתח
        </Button>
        <Button size="sm" variant="icon" aria-label="סגור התראה" onPress={() => onDismiss(n.id)}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </Button>
      </div>
    </section>
  );
}
