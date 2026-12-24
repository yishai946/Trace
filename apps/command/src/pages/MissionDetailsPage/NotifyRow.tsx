import { useId } from 'react';
import { Checkbox } from '../../components/Checkbox';
import styles from './MissionDetailsPage.module.css';

interface NotifyRowProps {
  /** The commander marks the change as significant: the searchers get a push and the Timeline records it. */
  notify: boolean;
  onChange: (notify: boolean) => void;
  disabled: boolean;
}

/** "עדכן את המחפשים בשטח": a row of its own under the form, with a sentence that says what saving will do. */
export function NotifyRow({ notify, onChange, disabled }: NotifyRowProps) {
  const hint = useId();
  return (
    <div className={styles.notify}>
      <Checkbox
        className={styles.notifyCheck}
        isSelected={notify}
        onChange={onChange}
        isDisabled={disabled}
        aria-describedby={hint}
      >
        <span className={styles.notifyTitle}>עדכן את המחפשים בשטח</span>
      </Checkbox>
      <span className={styles.syncBadge}>מסונכרן עם TRACE Field בשמירה</span>
      <p id={hint} className={styles.notifyHint}>
        {notify
          ? 'לאחר השמירה תישלח התראה לכל המחפשים, והשינוי יירשם בציר הזמן.'
          : 'השינוי יישמר ויופיע אצל המחפשים בשטח, בלי התראה ובלי רישום בציר הזמן.'}
      </p>
    </div>
  );
}
