import { Checkbox } from '../../components/Checkbox';
import styles from './MissionDetailsPage.module.css';

interface NotifyRowProps {
  /** The commander marks the change as significant: the searchers get a push and the Timeline records it. */
  notify: boolean;
  onChange: (notify: boolean) => void;
  disabled: boolean;
}

/** Whether the searchers are told about the save, with what each choice does. */
export function NotifyRow({ notify, onChange, disabled }: NotifyRowProps) {
  return (
    <div className={styles.notify}>
      <Checkbox isSelected={notify} onChange={onChange} isDisabled={disabled}>
        עדכן את המחפשים
      </Checkbox>
      <p className={styles.notifyHint}>
        {notify
          ? 'מסתנכרן ל-TRACE Field בשמירה. עם "עדכן את המחפשים" נשלחת התראה למחפשים ורשומה בציר הזמן.'
          : 'השינוי יישמר ויופיע אצל המחפשים בשטח, בלי התראה.'}
      </p>
    </div>
  );
}
