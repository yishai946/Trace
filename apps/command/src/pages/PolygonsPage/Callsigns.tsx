import type { Participant } from '@trace/schemas';
import { CallsignChip } from '../../components/CallsignChip';
import styles from './PolygonsPage.module.css';

/** A list of callsign chips, or the words for none. */
export function Callsigns({ label, searchers, none }: { label: string; searchers: Participant[]; none: string }) {
  if (searchers.length === 0) return <span className={styles.meta}>{none}</span>;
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
