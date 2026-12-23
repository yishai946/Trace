import type { Participant } from '@trace/schemas';
import { CallsignChip } from '../../components/CallsignChip';
import styles from './PolygonsPage.module.css';
import { SearcherList } from './SearcherList';

/** Up to this many searchers show as chips; more become a count that opens a searchable list. */
export const CHIPS_LIMIT = 6;

/** A list of callsign chips (a count with a searchable list when there are many), or the words for none. */
export function Callsigns({
  label,
  noun,
  searchers,
  none,
}: {
  label: string;
  /** What the many are called in the count and the search: `משובצים` or `מחפשים`. */
  noun: string;
  searchers: Participant[];
  none: string;
}) {
  if (searchers.length === 0) return <span className={styles.meta}>{none}</span>;
  if (searchers.length > CHIPS_LIMIT) return <SearcherList label={label} noun={noun} searchers={searchers} />;
  return (
    <ul className={styles.chips} aria-label={label}>
      {searchers.map((p) => (
        <li key={p.id} title={p.name}>
          <CallsignChip callsign={p.callsign} />
        </li>
      ))}
    </ul>
  );
}
