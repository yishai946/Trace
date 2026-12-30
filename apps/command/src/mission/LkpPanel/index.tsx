import type { LngLat } from '@trace/geo';
import type { CreateSightingBody, LkpDecision, LkpPoint, Mission, Sighting } from '@trace/schemas';
import { canChangeLkp, isMissionEnded } from '@trace/domain';
import { Button } from '../../components/Button';
import { PanelHead } from '../../components/PanelHead';
import { PanelTabs } from '../../components/PanelTabs';
import { PlusIcon } from '../../components/icons';
import { AddSighting } from './AddSighting';
import { CurrentLkp } from './CurrentLkp';
import styles from './LkpPanel.module.css';
import { PanelNotices } from './PanelNotices';
import { SightingList } from './SightingList';
import { useLkpTab } from './useLkpTab';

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

/** The sightings tab says how many there are, and how many wait for a decision; no count before they load. */
function sightingsLabel(sightings: Sighting[] | undefined) {
  if (!sightings) return 'תצפיות';
  const waiting = sightings.filter((s) => s.lkpCandidate).length;
  return `תצפיות (${sightings.length})${waiting > 0 ? ` · ${waiting} לאישור` : ''}`;
}

/** The Cd06 panel: the current LKP and the sightings on a timeline, a tab each, and the two-step add flow (UC-C04). */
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
  const [tab, setTab] = useLkpTab(selectedSightingId);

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
        title="נראה לאחרונה"
        actions={
          writable && (
            <Button variant="primary" size="sm" className={styles.add} isDisabled={!canChange} onPress={onStartAdd}>
              <PlusIcon />
              הוסף תצפית
            </Button>
          )
        }
        onClose={onClose}
      />
      <PanelNotices ended={ended} canChange={canChange} error={error} />
      <PanelTabs
        label="נקודה ותצפיות"
        selected={tab}
        onSelect={setTab}
        tabs={[
          {
            id: 'current',
            label: 'נקודה נוכחית',
            content: (
              <CurrentLkp
                mission={mission}
                lkps={lkps}
                selected={selectedSightingId === 'lkp'}
                onShowPoint={onShowPoint}
              />
            ),
          },
          {
            id: 'sightings',
            label: sightingsLabel(sightings),
            content: (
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
            ),
          },
        ]}
      />
    </aside>
  );
}
