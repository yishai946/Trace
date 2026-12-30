import type { Participant } from '@trace/schemas';
import type { ReactNode } from 'react';
import { CallsignChip } from '../../components/CallsignChip';
import { UnassignButton } from '../UnassignButton';
import styles from './PolygonInspector.module.css';

/** The polygon's searchers, each with "הסר מהאזור" (decision 136): an area with none can be deleted. */
export function AssignedList({
  assigned,
  onUnassign,
  busy,
  note,
}: {
  assigned: Participant[];
  onUnassign?: (participantId: string) => void;
  busy?: boolean;
  /** A line under a searcher, such as a move that waits for them. */
  note?: (participant: Participant) => ReactNode;
}) {
  return (
    <ul className={styles.searchers} aria-label="מחפשים משובצים">
      {assigned.map((p) => (
        <li key={p.id} className={styles.searcher}>
          <CallsignChip callsign={p.callsign} />
          <span className={styles.searcherName}>{p.name}</span>
          {onUnassign && (
            <UnassignButton
              participant={p}
              onUnassign={onUnassign}
              isDisabled={busy}
              variant="icon"
              aria-label={`הסר את ${p.name} מהאזור`}
            >
              ×
            </UnassignButton>
          )}
          {note?.(p)}
        </li>
      ))}
    </ul>
  );
}
