import { countOf } from '../../plural';
import type { Connection } from '../../components/ConnectionStatus';
import { Button } from '../../components/Button';
import { CloseIcon } from '../../components/icons';
import { ListState } from '../../components/ListState';
import type { NotificationItem } from '../../notifications/useNotificationCenter';
import { PhoneScreenBar } from '../../mission/PhoneScreenBar';
import { NotificationRow } from './NotificationRow';
import styles from './NotificationsPage.module.css';
import { useLeaveList } from './useLeaveList';

export interface NotificationsPageProps {
  /** Newest first. */
  notifications: NotificationItem[];
  onOpen: (notification: NotificationItem) => void;
  onMarkAllRead: () => void;
  /** The close button, Escape or a click beside the list. */
  onClose: () => void;
  /** The phone layout (a bar with the title and the connection, no panel frame). */
  phone?: { connection: Connection };
}

/** The commander's notifications of the open mission, newest first, each leading to what it is about; one button marks them all read, another closes the list. */
export function NotificationsPage({ notifications, onOpen, onMarkAllRead, onClose, phone }: NotificationsPageProps) {
  const list = useLeaveList(onClose);
  const unread = notifications.filter((n) => !n.read).length;
  const close = (
    <Button variant="icon" aria-label="סגור" onPress={onClose}>
      <CloseIcon />
    </Button>
  );
  return (
    <section ref={list} className={styles.page} data-phone={phone ? true : undefined} aria-label="התראות">
      {phone ? (
        <PhoneScreenBar title="התראות" connection={phone.connection} action={close} />
      ) : (
        <header className={styles.header}>
          <h1 className={styles.title}>התראות</h1>
          {close}
        </header>
      )}
      <div className={styles.toolbar}>
        <span className={styles.meta} role="status">
          {countOf(unread, 'אחת שלא נקראה', 'שלא נקראו', 'הכל נקרא')}
        </span>
        <Button size="sm" isDisabled={unread === 0} onPress={onMarkAllRead}>
          סמן הכל כנקרא
        </Button>
      </div>
      <div className={styles.body}>
        <ListState
          items={notifications}
          loadFailed={false}
          onRetry={() => undefined}
          className={styles.empty}
          text={{ failed: '', loading: '', empty: 'אין התראות במסע הזה עדיין.' }}
        >
          {(items) => (
            <ul className={styles.list} aria-label="רשימת התראות">
              {items.map((n) => (
                <NotificationRow key={n.id} notification={n} onOpen={onOpen} />
              ))}
            </ul>
          )}
        </ListState>
      </div>
    </section>
  );
}
