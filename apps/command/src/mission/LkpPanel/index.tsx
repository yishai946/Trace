import type { LngLat } from '@trace/geo';
import type { CreateSightingBody, LkpDecision, LkpPoint, Mission, Sighting } from '@trace/schemas';
import { canChangeLkp, isMissionEnded } from '@trace/domain';
import { Button } from '../../components/Button';
import { AddSighting } from './AddSighting';
import { CurrentLkp } from './CurrentLkp';
import styles from './LkpPanel.module.css';
import { PanelHead } from './PanelHead';
import { PanelNotices } from './PanelNotices';
import { SightingList } from './SightingList';

interface LkpPanelProps {
  mission: Mission;
  /** The mission's LKP history, newest first. */
  lkps: LkpPoint[] | undefined;
  sightings: Sighting[] | undefined;
  loading: boolean;
  loadFailed: boolean;
  /** The mission accepts LKP changes and the console is online. */
  canChange: boolean;
  busy: boolean;
  error: string | null;
  selectedSightingId: string | null;
  /** The add form is open; the position comes from a click on the map. */
  adding: { position: LngLat | null } | null;
  onRetry: () => void;
  onStartAdd: () => void;
  onCancelAdd: () => void;
  onSubmit: (body: CreateSightingBody, asLkp: boolean) => void;
  onDecide: (sightingId: string, decision: LkpDecision) => void;
  onIncludeInHeatmap: (sightingId: string, included: boolean) => void;
  /** Shows a sighting, or the current LKP (`lkp`), on the map. */
  onShowPoint: (id: string) => void;
  /** A field of the add form was edited. */
  onEdit: () => void;
  onClose: () => void;
}

const sightingsCount = (count: number) => (count === 1 ? 'תצפית אחת' : `${count} תצפיות`);

/** The Cd06 panel: the current LKP pinned on top, the sightings on a timeline, and the two-step add flow (UC-C04). */
export function LkpPanel({
  mission,
  lkps,
  sightings,
  loading,
  loadFailed,
  canChange,
  busy,
  error,
  selectedSightingId,
  adding,
  onRetry,
  onStartAdd,
  onCancelAdd,
  onSubmit,
  onDecide,
  onIncludeInHeatmap,
  onShowPoint,
  onEdit,
  onClose,
}: LkpPanelProps) {
  const ended = isMissionEnded(mission.status);
  const disabled = !canChange || busy;
  const writable = canChangeLkp(mission.status);
  const currentLkp = lkps?.find((p) => p.current) ?? mission.lkp;

  if (adding && writable) {
    return (
      <AddSighting
        position={adding.position}
        current={currentLkp}
        busy={disabled}
        error={error}
        onSubmit={onSubmit}
        onCancel={onCancelAdd}
        onEdit={onEdit}
      />
    );
  }

  return (
    <aside className={styles.panel} aria-label="נראה לאחרונה ותצפיות">
      <PanelHead
        title="נראה לאחרונה ותצפיות"
        subtitle={`נקודה אחת פעילה, ${sightingsCount(sightings?.length ?? 0)}`}
        onClose={onClose}
      />

      {/* The head and the add button stay; the current LKP and the timeline between them scroll as one. */}
      <div className={styles.body} data-testid="lkp-panel-body">
        <CurrentLkp mission={mission} lkps={lkps} selected={selectedSightingId === 'lkp'} onShowPoint={onShowPoint} />

        <div className={`${styles.section} ${styles.sightings}`}>
          <div className={styles.titleRow}>
            <h2 className={styles.title}>
              תצפיות <span className={styles.meta}>{sightings?.length ?? 0}</span>
            </h2>
            <span className={styles.meta}>מהחדשה לישנה</span>
          </div>

          <PanelNotices ended={ended} canChange={canChange} error={error} />

          <SightingList
            sightings={sightings}
            loading={loading}
            loadFailed={loadFailed}
            onRetry={onRetry}
            selectedSightingId={selectedSightingId}
            writable={writable}
            current={currentLkp}
            disabled={disabled}
            onDecide={onDecide}
            onIncludeInHeatmap={onIncludeInHeatmap}
            onShowPoint={onShowPoint}
          />
        </div>
      </div>

      {writable && (
        <div className={styles.foot}>
          <Button variant="primary" className={styles.add} isDisabled={!canChange} onPress={onStartAdd}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
            הוסף תצפית
          </Button>
        </div>
      )}
    </aside>
  );
}
