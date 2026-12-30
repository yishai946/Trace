import type { ReactNode } from 'react';
import type { LkpPoint, Mission, Participant, Sighting } from '@trace/schemas';
import styles from '../App.module.css';
import { BoundaryEditSlot } from './BoundaryEditSlot';
import { LkpPanel } from '../../mission/LkpPanel';
import type { ScanRoutesPlan } from '../../mission/ScanRoutesPanel';
import { AreaNotices } from './AreaNotices';
import { PolygonPanel } from './PolygonPanel';
import { ProposalPanel, isProposalOpen } from './ProposalPanel';
import type { AreaProposals } from './useAreaProposals';
import type { useSlotSelection } from './useSlotSelection';
import type { usePolygonEdit } from './usePolygonEdit';
import type { useSightingPanel } from './useSightingPanel';

interface WorkspacePanelsProps {
  mission: Mission;
  participants: Participant[];
  polygon: ReturnType<typeof usePolygonEdit>;
  /** The recommended area (UC-C25) and the smart split (decision 134), open or not. */
  proposals: AreaProposals;
  /** The selected polygon's scan routes (#605). */
  scanRoutes: ScanRoutesPlan;
  sighting: ReturnType<typeof useSightingPanel>;
  /** Undefined until loaded; the panel shows loading or the failure. */
  sightings: Sighting[] | undefined;
  /** The LKP history, newest first. */
  lkps: LkpPoint[] | undefined;
  sightingsLoading: boolean;
  sightingsFailed: boolean;
  onRetrySightings: () => void;
  canEditPolygons: boolean;
  canChangeSightings: boolean;
  offline: boolean;
  /** The summary of an ended mission: it shows while nothing else holds the slot. */
  summary?: ReactNode;
  /** The details of the calculation, while they are asked for: they hold the slot over the other panels. */
  basisCard: ReactNode;
  /** A searcher's panel is open and holds the slot. */
  searcherOpen: boolean;
  /** Where the panels take the map: closing the polygon, showing a point and starting to add a sighting. */
  slot: Pick<ReturnType<typeof useSlotSelection>, 'selectPolygon' | 'showPoint' | 'toggleAddSighting'>;
}

/**
 * What floats on the mission map beside the rally point panel. The end-side slot holds one panel: the polygon
 * Inspector, or the LKP and sightings panel while no polygon is selected. Editing a boundary replaces both with its bar.
 */
export function WorkspacePanels({
  mission,
  participants,
  polygon,
  proposals,
  scanRoutes,
  sighting,
  sightings,
  lkps,
  sightingsLoading,
  sightingsFailed,
  onRetrySightings,
  canEditPolygons,
  canChangeSightings,
  offline,
  summary,
  searcherOpen,
  slot,
  basisCard,
}: WorkspacePanelsProps) {
  const { selected, edit } = polygon;
  if (edit && selected) {
    return <BoundaryEditSlot polygon={polygon} selected={selected} draft={edit.draft} offline={offline} />;
  }

  // A proposal of areas waits behind the card with its draft.
  if (basisCard) return basisCard;

  if (!selected && isProposalOpen(proposals)) {
    return <ProposalPanel {...proposals} polygon={polygon} offline={offline} />;
  }

  if (selected) {
    return (
      <PolygonPanel
        key={selected.id}
        mission={mission}
        selected={selected}
        participants={participants}
        polygon={polygon}
        scanRoutes={scanRoutes}
        canEditPolygons={canEditPolygons}
        offline={offline}
        onClose={() => slot.selectPolygon(null)}
      />
    );
  }

  return (
    <>
      <AreaNotices
        key={mission.id}
        missionId={mission.id}
        polygons={polygon.polygons}
        canPropose={canEditPolygons && !offline && mission.status === 'active' && proposals.division.hasMap}
        onPropose={proposals.division.start}
        onReplace={proposals.replaceAreas}
      />
      {sighting.open && !edit && (
        <div className={`${styles.inspector} ${styles.scrolling}`}>
          <LkpPanel
            mission={mission}
            lkps={lkps}
            sightings={sightings}
            loading={sightingsLoading}
            loadFailed={sightingsFailed}
            canChange={canChangeSightings}
            busy={sighting.busy}
            error={sighting.error}
            selectedSightingId={sighting.selectedId}
            adding={sighting.adding}
            onRetry={onRetrySightings}
            onStartAdd={slot.toggleAddSighting}
            onCancelAdd={sighting.cancelAdd}
            onEdit={sighting.clearError}
            onSubmit={sighting.submit}
            onDecide={sighting.decide}
            onIncludeInHeatmap={sighting.includeInHeatmap}
            onShowPoint={slot.showPoint}
            onClose={sighting.close}
          />
        </div>
      )}
      {!sighting.open && !searcherOpen && summary}
      {polygon.error && (
        <p className={styles.notice} role="alert">
          {polygon.error}
        </p>
      )}
    </>
  );
}
