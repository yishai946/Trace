import type { LkpDecision, LkpPoint, Mission, Sighting } from '@trace/schemas';
import { Button } from '../../components/Button';
import { CurrentLkp } from '../../mission/LkpPanel/CurrentLkp';
import { PanelNotices } from '../../mission/LkpPanel/PanelNotices';
import { SightingList } from '../../mission/LkpPanel/SightingList';
import styles from './SightingsPage.module.css';

export interface SightingsPageProps {
  mission: Mission;
  /** Undefined while loading. */
  sightings: Sighting[] | undefined;
  /** The LKP history, newest first. */
  lkps: LkpPoint[] | undefined;
  loading: boolean;
  loadFailed: boolean;
  onRetry: () => void;
  /** The mission is over: the page is read-only. */
  ended: boolean;
  /** A new sighting can be added now: the mission is live and there is a connection. */
  canAdd: boolean;
  /** Opens the add form on the map, where the position is chosen. */
  onAdd: () => void;
  /** Missing when the mission cannot change LKP now (offline or ended). */
  onDecide: ((sightingId: string, decision: LkpDecision) => void) | undefined;
  busy: boolean;
  error: string | null;
}

const count = (n: number) => (n === 1 ? 'תצפית אחת' : `${n} תצפיות`);

/** The Sightings page: the current last-seen point and every sighting of the mission, reachable without reporting one (UC-C04). */
export function SightingsPage({
  mission,
  sightings,
  lkps,
  loading,
  loadFailed,
  onRetry,
  ended,
  canAdd,
  onAdd,
  onDecide,
  busy,
  error,
}: SightingsPageProps) {
  const writable = !ended;
  return (
    <section className={styles.panel} aria-label="נראה לאחרונה ותצפיות">
      <div className={styles.head}>
        <div className={styles.titles}>
          <h1 className={styles.title}>נראה לאחרונה ותצפיות</h1>
          <span className={styles.meta}>נקודה אחת פעילה, {count(sightings?.length ?? 0)}, מהחדשה לישנה</span>
        </div>
        {writable && (
          <Button variant="primary" isDisabled={!canAdd} onPress={onAdd}>
            הוסף תצפית
          </Button>
        )}
      </div>

      <div className={styles.body}>
        <div className={styles.lkp}>
          <CurrentLkp mission={mission} lkps={lkps} />
        </div>
        <div className={styles.sightings}>
          <PanelNotices ended={ended} canChange={writable && canAdd} error={error} />
          <SightingList
            sightings={sightings}
            loading={loading}
            loadFailed={loadFailed}
            onRetry={onRetry}
            selectedSightingId={null}
            writable={writable && !!onDecide}
            disabled={busy || !onDecide}
            onDecide={(id, decision) => onDecide?.(id, decision)}
          />
        </div>
      </div>
    </section>
  );
}
