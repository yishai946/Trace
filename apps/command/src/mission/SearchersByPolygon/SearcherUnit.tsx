import type { Participant } from '@trace/schemas';
import { CallsignChip } from '../../components/CallsignChip';
import type { OutsideSearcher } from '../outsideSearchers';
import { statusLabel } from '../participantStatus';
import { timeLabel } from '../timeLabel';
import styles from './SearchersByPolygon.module.css';

interface SearcherUnitProps {
  searcher: Participant;
  sos: boolean;
  /** Set while they are outside their polygon (UC-S04). */
  outside?: OutsideSearcher;
  onOpen: (participantId: string) => void;
}

/** What the commander reads first: an active SOS, no connection, no GPS (decision 42), else the searcher's state. */
function stateText(p: Participant, sos: boolean, outside?: OutsideSearcher) {
  if (sos) return 'SOS';
  if (p.offline) return 'לא מקוון';
  if (p.gpsUnavailableSince) return 'אין GPS';
  if (outside) return `מחוץ לגבול, ${outside.meters} מ׳`;
  // A new searcher is not yet in a polygon: say so, so the commander assigns them.
  return p.status === 'available' ? 'ממתין לשיבוץ' : statusLabel(p);
}

/** The row's accent: SOS, then no connection, then outside or no GPS, then waiting for an assignment. */
function toneOf(p: Participant, sos: boolean, outside?: OutsideSearcher) {
  if (sos) return 'sos';
  if (p.offline) return 'offline';
  if (p.gpsUnavailableSince || outside) return 'outside';
  return p.status === 'available' ? 'waiting' : undefined;
}

/** One searcher in the Cd04 panel (Trace Console `tc-unit`): callsign, name, state with the last update, battery. */
export function SearcherUnit({ searcher: p, sos, outside, onOpen }: SearcherUnitProps) {
  const updatedAt = p.lastUpdateAt ?? p.positionAt;
  const tone = toneOf(p, sos, outside);
  return (
    <button type="button" className={styles.unit} data-tone={tone} onClick={() => onOpen(p.id)}>
      <CallsignChip
        callsign={p.callsign}
        state={sos ? 'sos' : p.offline ? 'offline' : p.status === 'available' ? 'waiting' : 'normal'}
      />
      <span className={styles.body}>
        <span className={styles.name}>{p.name}</span>
        <span className={styles.status}>
          {stateText(p, sos, outside)}
          {updatedAt && (
            <>
              {', '}
              <time dateTime={updatedAt}>{timeLabel(updatedAt)}</time>
            </>
          )}
        </span>
      </span>
      {p.battery && <span className={styles.meta}>{p.battery.level}%</span>}
    </button>
  );
}
