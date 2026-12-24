import { countOf } from '../../plural';
import { Button } from '../Button';
import { Tip } from '../Tip';
import styles from './NotificationBell.module.css';

interface NotificationBellProps {
  unreadCount: number;
  /** The notifications page is open. */
  current?: boolean;
  onPress: () => void;
  placement?: 'top' | 'bottom';
}

/** What the bell is called, with the unread count when there is one. */
export const bellLabel = (unreadCount: number) =>
  unreadCount > 0 ? `התראות, ${countOf(unreadCount, 'אחת שלא נקראה', 'שלא נקראו')}` : 'התראות';

/** Moves the focus to the bell, where notifications are: after a popup or the notifications list goes away. */
export const focusBell = () => document.querySelector<HTMLElement>('[data-notification-bell]')?.focus();

/** The bell of the app bar: a tooltip, the number of unread notifications on it, and the notifications page behind it. */
export function NotificationBell({ unreadCount, current, onPress, placement = 'bottom' }: NotificationBellProps) {
  const label = bellLabel(unreadCount);
  return (
    <Tip label={label} placement={placement}>
      <Button
        variant="icon"
        className={styles.bell}
        aria-label={label}
        data-notification-bell
        aria-current={current ? 'page' : undefined}
        onPress={onPress}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M6 9a6 6 0 0 1 12 0c0 6 2.5 7.5 2.5 7.5h-17S6 15 6 9zM10 20a2 2 0 0 0 4 0" />
        </svg>
        {unreadCount > 0 && (
          <span className={styles.count} aria-hidden="true">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Button>
    </Tip>
  );
}
