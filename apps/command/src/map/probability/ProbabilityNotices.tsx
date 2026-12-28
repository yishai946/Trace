import { useState } from 'react';
import { Button } from '../../components/Button';
import { CloseIcon } from '../../components/icons';
import { dismissNotice, isNoticeDismissed } from './dismissedNotices';
import type { ProbabilityInfo } from './info';
import styles from './probability.module.css';

/**
 * What is wrong with the probability map, or going on with it: why there is none, a calculation, a stale or offline map.
 * A message can be closed, so it does not stay over the map; a warning cannot, it stays while it holds.
 */
export function ProbabilityNotices({ info }: { info: ProbabilityInfo }) {
  // Closing changes a store outside React; the count renders the list again.
  const [, setClosed] = useState(0);
  const keyOf = (text: string) => `${info.missionId ?? ''}:${text}`;
  const shown = info.notices.filter((notice) => notice.kind === 'warning' || !isNoticeDismissed(keyOf(notice.text)));
  if (shown.length === 0) return null;
  return (
    <ul className={styles.notices} aria-label="מצב מפת ההסתברות">
      {shown.map((notice) => (
        <li key={notice.text} className={styles.notice} data-kind={notice.kind}>
          <span className={styles.noticeText} role="status">
            {notice.text}
          </span>
          {notice.kind === 'info' && (
            <Button
              className={styles.close}
              variant="icon"
              size="sm"
              aria-label="סגור הודעה"
              onPress={() => {
                dismissNotice(keyOf(notice.text));
                setClosed((count) => count + 1);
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
