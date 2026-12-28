import type { Participant } from '@trace/schemas';
import { EndButton } from '../EndButton';
import { UnassignButton } from '../UnassignButton';
import styles from '../SearcherPanel/SearcherPanel.module.css';

/** Taking the searcher off their polygon (decision 136) and out of the mission (UC-C18). */
export function RemovalActions({
  searcher,
  onUnassign,
  onEnd,
  error,
}: {
  searcher: Participant;
  onUnassign?: (participantId: string) => void;
  onEnd?: (participantId: string) => void;
  error?: string | null;
}) {
  if (searcher.status === 'ended' || (!onUnassign && !onEnd)) return null;
  return (
    <>
      <div className={styles.actions}>
        {searcher.status === 'assigned' && (
          <UnassignButton participant={searcher} onUnassign={onUnassign}>
            הסר מהאזור
          </UnassignButton>
        )}
        <EndButton participant={searcher} onEnd={onEnd} />
      </div>
      {error && (
        <p className={styles.warning} role="alert">
          {error}
        </p>
      )}
    </>
  );
}
