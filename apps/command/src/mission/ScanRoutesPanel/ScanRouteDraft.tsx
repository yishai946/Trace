import { formatCallsign } from '@trace/domain';
import type { Participant, ScanRoutesProposal } from '@trace/schemas';
import { useId } from 'react';
import { Button } from '../../components/Button';
import { CallsignChip } from '../../components/CallsignChip';
import { routeFacts } from './routeFacts';
import { SpacingField } from './SpacingField';
import { TerrainNotice } from './TerrainNotice';
import styles from './ScanRoutesPanel.module.css';

interface ScanRouteDraftProps {
  draft: ScanRoutesProposal;
  /** The searchers assigned to the polygon. */
  assigned: Participant[];
  busy: boolean;
  onPropose: (spacingMeters: number) => void;
  /** Swaps the searchers of two routes. */
  onSwap: (index: number, other: number) => void;
  onApprove: () => void;
  onCancel: () => void;
}

const nameOf = (searcher: Participant) => `${formatCallsign(searcher.callsign)} ${searcher.name}`;

/** A proposal under review: the spacing, each searcher's route, swapping searchers, and approving. */
export function ScanRouteDraft({ draft, assigned, busy, onPropose, onSwap, onApprove, onCancel }: ScanRouteDraftProps) {
  const warningId = useId();
  const offline = assigned.filter((p) => p.offline);
  const searcherOf = (index: number) => assigned.find((p) => p.id === draft.routes[index]?.participantId);
  return (
    <>
      <p className={styles.hint}>הצעה בלבד: שום דבר לא נשמר ולא נשלח עד האישור.</p>
      <TerrainNotice draft={draft} />
      <SpacingField key={draft.spacingMeters} spacingMeters={draft.spacingMeters} busy={busy} onPropose={onPropose} />
      <ol className={styles.routes} aria-label="מסלולים מוצעים">
        {draft.routes.map((route, index) => {
          const searcher = searcherOf(index);
          const next = searcherOf(index + 1);
          return (
            <li key={index} className={styles.route}>
              {searcher && <CallsignChip callsign={searcher.callsign} />}
              <span className={styles.facts}>{routeFacts(route)}</span>
              {searcher && next && (
                <Button
                  size="sm"
                  variant="secondary"
                  isDisabled={busy}
                  aria-label={`החלף מסלולים בין ${nameOf(searcher)} ל־${nameOf(next)}`}
                  onPress={() => onSwap(index, index + 1)}
                >
                  ⇅ החלף
                </Button>
              )}
            </li>
          );
        })}
      </ol>
      <p id={warningId} className={styles.warning} role="status">
        {offline.length > 0 && `${offline.map(nameOf).join(', ')} לא מקוון. אי אפשר לשנות את המשימה עד שיחזור.`}
      </p>
      <div className={styles.row}>
        <Button
          variant="primary"
          isDisabled={busy || offline.length > 0}
          aria-describedby={offline.length > 0 ? warningId : undefined}
          onPress={onApprove}
        >
          אשר ושלח
        </Button>
        <Button variant="secondary" isDisabled={busy} onPress={onCancel}>
          ביטול
        </Button>
      </div>
    </>
  );
}
