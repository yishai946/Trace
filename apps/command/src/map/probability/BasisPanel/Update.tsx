import type { ProbabilityBasis } from '@trace/schemas';
import { dateTimeLabel } from '../../../mission/timeLabel';
import type { ProbabilityInfo } from '../info';
import { percentOf } from '../percent';
import { SOURCE } from './names';
import styles from './BasisPanel.module.css';

/** When the map was made and changed, what the search has taken off it, and the book behind it. */
export function Update({ info, basis }: { info: ProbabilityInfo; basis: ProbabilityBasis }) {
  return (
    <>
      <p className={styles.text}>
        {info.searchedShare
          ? `החיפוש הוריד כ־${percentOf(info.searchedShare)} מההסתברות.`
          : 'עוד לא נסרק שטח שמשנה את המפה.'}
        {basis.clues.length > 0 && ` תצפיות במפה: ${basis.clues.length}.`}
      </p>
      <p className={styles.note}>נראה לאחרונה: {dateTimeLabel(basis.lkp.observedAt)}</p>
      {info.updatedAt && <p className={styles.note}>עודכנה: {dateTimeLabel(info.updatedAt)}</p>}
      <p className={styles.note}>{SOURCE}</p>
    </>
  );
}
