import { Button } from '../../components/Button';
import { CloseIcon } from '../../components/icons';
import type { ProbabilityInfo } from './info';
import styles from './probability.module.css';
import { useDismissedNotices } from './useDismissedNotices';

/** The map takes the focus of a button that goes away, so the keyboard stays where the commander was looking. */
const focusMap = () => document.querySelector<HTMLElement>('.maplibregl-canvas')?.focus();

/**
 * What is wrong with the probability map, or going on with it: why there is none, a calculation, a stale or offline map.
 * The message about a missing input can be closed, so it does not stay over the map; the others stay while they hold.
 */
export function ProbabilityNotices({ info }: { info: ProbabilityInfo }) {
  const { shown, close } = useDismissedNotices(info);
  if (shown.length === 0) return null;
  return (
    <ul className={styles.notices} aria-label="מצב מפת ההסתברות">
      {shown.map((notice) => (
        <li key={notice.text} className={styles.notice} data-kind={notice.kind}>
          <span className={styles.noticeText} role="status">
            {notice.text}
          </span>
          {notice.closable && (
            <Button
              className={styles.close}
              variant="icon"
              size="sm"
              aria-label="סגור הודעה"
              onPress={() => {
                focusMap();
                close(notice.text);
              }}
            >
              <CloseIcon />
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
