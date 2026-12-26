import type { LkpDecision, LkpPoint, Mission, Sighting } from '@trace/schemas';
import { Button } from '../../components/Button';
import { CurrentLkp } from '../../mission/LkpPanel/CurrentLkp';
import { PanelNotices } from '../../mission/LkpPanel/PanelNotices';
import { SightingList } from '../../mission/LkpPanel/SightingList';
import type { Connection } from '../../components/ConnectionStatus';
import { PhoneScreenBar } from '../../mission/PhoneScreenBar';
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
  /** Missing when the heat map cannot change now (offline or ended). */
  onIncludeInHeatmap: ((sightingId: string, included: boolean) => void) | undefined;
  /** Opens the map on a sighting, or on the current LKP (`lkp`). */
  onShowPoint: (id: string) => void;
  busy: boolean;
  error: string | null;
  /** The phone layout: a top bar with the connection light, and a way back to the Reports screen. */
  phone?: { connection: Connection; onBack: () => void };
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
  onIncludeInHeatmap,
  onShowPoint,
  busy,
  error,
  phone,
}: SightingsPageProps) {
  const writable = !ended;
  return (
    <section className={styles.panel} data-phone={phone ? '' : undefined} aria-label="נראה לאחרונה ותצפיות">
      {phone && <PhoneScreenBar title="תצפיות" connection={phone.connection} />}
      <div className={styles.head}>
        <div className={styles.titles}>
          {phone ? (
            <h2 className={styles.title}>נראה לאחרונה ותצפיות</h2>
          ) : (
            <h1 className={styles.title}>נראה לאחרונה ותצפיות</h1>
          )}
          <span className={styles.meta}>נקודה אחת פעילה, {count(sightings?.length ?? 0)}, מהחדשה לישנה</span>
        </div>
        {phone && (
          <Button variant="secondary" onPress={phone.onBack}>
            חזרה לדיווחים
          </Button>
        )}
        {writable && (
          <Button variant="primary" isDisabled={!canAdd} onPress={onAdd}>
            הוסף תצפית
          </Button>
        )}
      </div>

      <div className={styles.body}>
        <CurrentLkp mission={mission} lkps={lkps} onShowPoint={onShowPoint} />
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
            current={lkps?.find((p) => p.current) ?? mission.lkp}
            onDecide={(id, decision) => onDecide?.(id, decision)}
            onIncludeInHeatmap={(id, included) => onIncludeInHeatmap?.(id, included)}
            onShowPoint={onShowPoint}
          />
        </div>
      </div>
    </section>
  );
}
