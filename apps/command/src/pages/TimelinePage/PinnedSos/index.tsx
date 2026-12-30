import type { Participant, Sos } from '@trace/schemas';
import { Button } from '../../../components/Button';
import { SosCard } from './SosCard';
import styles from './PinnedSos.module.css';

export interface PinnedSosProps {
  /** Newest first, as the API returns them. `undefined` while loading. */
  sos: Sos[] | undefined;
  loadFailed: boolean;
  onRetry: () => void;
  /** For the sender's phone number. */
  participants: Participant[];
  /** Undefined while closing is blocked: no connection. */
  onClose?: (sosId: string) => void;
  /** The SOS being closed, if any. */
  closingId: string | null;
  error: string | null;
}

/**
 * The active SOS at the top of the Timeline (UC-C14, UC-C19), outside its list: it shows whatever the list's filter,
 * page or scroll is. It comes from the SOS list, not from the Timeline events, and says so when that is unknown.
 */
export function PinnedSos({ sos, loadFailed, onRetry, participants, onClose, closingId, error }: PinnedSosProps) {
  const active = sos?.filter((s) => s.status === 'active') ?? [];
  const phoneOf = (s: Sos) => participants.find((p) => p.id === s.sender.participantId)?.phone;
  // Cached SOS without an active one say nothing once a reload fails: a new one may be out there.
  if (sos && active.length === 0 && !error && !loadFailed) return null;

  return (
    <section className={styles.pinned} aria-label="SOS פעיל">
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      {loadFailed && (
        <div className={styles.error} role="alert">
          לא ניתן לטעון את קריאות ה-SOS מהשרת.
          <Button size="sm" onPress={onRetry}>
            נסה שוב
          </Button>
        </div>
      )}
      {active.length > 1 && <p className={styles.count}>{active.length} קריאות SOS פעילות</p>}
      {!sos && !loadFailed && <p className={styles.loading}>טוען קריאות SOS…</p>}
      {active.map((s) => (
        <SosCard key={s.id} sos={s} phone={phoneOf(s)} onClose={onClose} closing={closingId === s.id} />
      ))}
    </section>
  );
}
