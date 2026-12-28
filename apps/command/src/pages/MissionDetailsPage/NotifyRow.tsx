import { useId } from 'react';
import { Checkbox } from '../../components/Checkbox';
import styles from './MissionDetailsPage.module.css';

interface NotifyRowProps {
  /** The commander marks the change as significant: the searchers get a push and the Timeline records it. */
  notify: boolean;
  onChange: (notify: boolean) => void;
  disabled: boolean;
}

/** "עדכן את המחפשים בשטח", beside the save: what saving will do is its tooltip and its accessible description. */
export function NotifyRow({ notify, onChange, disabled }: NotifyRowProps) {
  const hint = useId();
  const text = notify
    ? 'לאחר השמירה תישלח התראה לכל המחפשים, והשינוי יירשם בציר הזמן.'
    : 'השינוי יישמר ויופיע אצל המחפשים בשטח, בלי התראה ובלי רישום בציר הזמן.';
  return (
    <span className={styles.notify} title={text}>
      <Checkbox isSelected={notify} onChange={onChange} isDisabled={disabled} aria-describedby={hint}>
        <span className={styles.notifyTitle}>עדכן את המחפשים בשטח</span>
      </Checkbox>
      <span id={hint} className={styles.hidden}>
        {text}
      </span>
    </span>
  );
}
