import type { Participant } from '@trace/schemas';
import { lastGpsState } from '../participantStatus';
import { timeLabelWithDate } from '../timeLabel';
import styles from './SearcherPanel.module.css';

/** The GPS state the phone of a searcher who is no longer tracked last reported; nothing if it never did. */
export function LastGpsFact({ searcher }: { searcher: Participant }) {
  const state = lastGpsState(searcher);
  if (!state) return null;
  const since = searcher.gpsUnavailableSince;
  return (
    <div>
      <dt>GPS (אחרון)</dt>
      <dd className={since ? styles.warn : undefined}>
        {since ? (
          <>
            לא זמין מאז <time dateTime={since}>{timeLabelWithDate(since)}</time>
          </>
        ) : (
          'תקין'
        )}
      </dd>
    </div>
  );
}
