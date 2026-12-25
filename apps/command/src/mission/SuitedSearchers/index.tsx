import type { SearcherFit } from '@trace/domain';
import type { Participant } from '@trace/schemas';
import { useId } from 'react';
import { CallsignChip } from '../../components/CallsignChip';
import styles from './SuitedSearchers.module.css';

export interface SuitedSearcher {
  searcher: Participant;
  fit: SearcherFit;
}

interface SuitedSearchersProps {
  /** The waiting searchers who suit the area, best first. */
  suited: readonly SuitedSearcher[];
  /** How many searchers wait for an assignment at all. */
  waiting: number;
  /** What the advice lacked for this area, in words ("אין נתוני שטח"); empty when nothing. */
  missing: string;
}

/** The reason in one phrase: the two heaviest rules. */
const reasonOf = (fit: SearcherFit) => fit.reasons.slice(0, 2).join(' · ');

/**
 * The waiting searchers whose profile suits the open area (UC-C26), each with the reason in words. A recommendation
 * only: the commander assigns from the searchers page as usual.
 */
export function SuitedSearchers({ suited, waiting, missing }: SuitedSearchersProps) {
  const titleId = useId();
  return (
    <section aria-labelledby={titleId}>
      <h3 id={titleId} className={styles.title}>
        מחפשים זמינים שמתאימים
      </h3>
      {suited.length > 0 ? (
        <ul className={styles.list}>
          {suited.map(({ searcher, fit }) => (
            <li key={searcher.id} className={styles.row}>
              <CallsignChip callsign={searcher.callsign} state="waiting" />
              <span className={styles.who}>
                <span className={styles.name}>{searcher.name}</span>
                <span className={styles.reason}>{reasonOf(fit)}</span>
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className={styles.empty}>
          {waiting === 0 ? 'אין מחפשים שממתינים לשיבוץ.' : 'אין מחפש זמין שהפרופיל שלו מתאים במיוחד לאזור.'}
        </p>
      )}
      {missing && <p className={styles.note}>{missing}, ההתאמה לפי מה שיש.</p>}
    </section>
  );
}
