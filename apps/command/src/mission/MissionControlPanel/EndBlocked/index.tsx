import { sosBlockMessage } from '../../endLocatedErrorMessage';
import styles from '../MissionControlPanel.module.css';
import { BlockedButton } from './BlockedButton';

/** The ways to end while an SOS is active: both greyed, each explaining what has to happen first (#800). */
export function EndBlocked({ names }: { names: string[] }) {
  const reason = sosBlockMessage(names);
  return (
    <div className={styles.ending} role="group" aria-label="סיום המסע">
      <p className={styles.label}>איך המסע מסתיים?</p>
      <div className={styles.endButtons}>
        <BlockedButton label="הנעדר אותר…" reason={reason} />
        <BlockedButton label="הפסק חיפוש…" reason={reason} />
      </div>
    </div>
  );
}
