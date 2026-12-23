import { Button } from '../../components/Button';
import { CallsignChip } from '../../components/CallsignChip';
import type { SafetyWarning } from '../safetyWarnings';
import styles from './ActiveWarnings.module.css';

/** The closed warnings that still hold, each with the way to open its searcher. */
export function WarningList({
  warnings,
  onOpen,
}: {
  warnings: SafetyWarning[];
  onOpen: (participantId: string) => void;
}) {
  return (
    <ul className={styles.list}>
      {warnings.map((w) => (
        <li key={w.key} className={styles.item}>
          <span className={styles.text}>
            {w.callsign !== null && <CallsignChip callsign={w.callsign} />} <b>{w.name}</b> {w.message}
          </span>
          {w.participantId && (
            <Button size="sm" aria-label={`פתח את ${w.name}`} onPress={() => onOpen(w.participantId ?? '')}>
              פתח
            </Button>
          )}
        </li>
      ))}
    </ul>
  );
}
