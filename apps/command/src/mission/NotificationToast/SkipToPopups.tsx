import styles from './NotificationToast.module.css';

/** The popups' stack, for the skip button to focus. */
export const POPUPS_ID = 'notification-popups';

/** The first thing a keyboard reaches while a popup is showing, so an urgent one does not wait behind the whole map. It shows only when focused. */
export function SkipToPopups({ show }: { show: boolean }) {
  if (!show) return null;
  return (
    <button type="button" className={styles.skip} onClick={() => document.getElementById(POPUPS_ID)?.focus()}>
      דלג להתראות
    </button>
  );
}
