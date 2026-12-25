import { timeLabel } from '../../mission/timeLabel';
import type { NotificationItem } from '../../notifications/useNotificationCenter';
import styles from './NotificationsPage.module.css';

/** One notification: a button over the whole row. Unread is a "חדש" tag and a bold title, so it does not rest on color. */
export function NotificationRow({
  notification: n,
  onOpen,
}: {
  notification: NotificationItem;
  onOpen: (notification: NotificationItem) => void;
}) {
  return (
    <li className={styles.item}>
      <button type="button" className={styles.row} data-unread={!n.read || undefined} onClick={() => onOpen(n)}>
        <span className={styles.tags}>
          {/* A closed SOS or a searcher who is back is no longer urgent: it reads "טופל" alone, so the eye goes to the open ones. */}
          {!(n.resolved && (n.kind === 'sos' || n.kind === 'warning')) && (
            <span className={styles.tag} data-severity={n.severity}>
              {n.severity === 'critical' ? 'קריטי' : 'מידע'}
            </span>
          )}
          {n.resolved && <span className={styles.tag}>טופל</span>}
          {!n.read && (
            <span className={styles.tag} data-new>
              חדש
            </span>
          )}
        </span>
        <span className={styles.text}>
          <span className={styles.heading}>{n.title}</span>
          <span className={styles.detail}>{n.detail}</span>
        </span>
        <time className={styles.time} dateTime={n.occurredAt}>
          {timeLabel(n.occurredAt)}
        </time>
      </button>
    </li>
  );
}
