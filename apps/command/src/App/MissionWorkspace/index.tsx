import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import type { LkpPoint, Mission, MissionPolygon, Participant, Report, Sighting, Sos } from '@trace/schemas';
import { isMissionEnded } from '@trace/domain';
import type { ReactNode } from 'react';
import { MissionMap, type MapFocus } from '../../map/MissionMap';
import { CornerSlots } from './CornerSlots';
import { usePolygonEdit, type PolygonSelection } from './usePolygonEdit';
import { SearcherSlot } from './SearcherSlot';
import { useSlotSelection } from './useSlotSelection';
import { addActions } from './addActions';
import { useEndLocated } from './useEndLocated';
import { useAddSightingRequest } from './useAddSightingRequest';
import { useBoundaryEditRequest, type BoundaryEditRequest } from './useBoundaryEditRequest';
import { useSightingRequest } from './useSightingRequest';
import { useMapClick } from './useMapClick';
import { useScanRoutePlan } from './useScanRoutePlan';
import { useSearcherPanel } from './useSearcherPanel';
import { useSightingPanel } from './useSightingPanel';
import { useWorkspaceAccess } from './useWorkspaceAccess';
import { draftSpot, useWorkspaceMapData } from './useWorkspaceMapData';
import { WorkspacePanels } from './WorkspacePanels';

interface MissionWorkspaceProps {
  provider: MapProvider;
  focus: MapFocus | null;
  mission: Mission;
  polygons: MissionPolygon[];
  participants: Participant[];
  /** Undefined until loaded; the panel shows loading or the failure. */
  sightings: Sighting[] | undefined;
  /** The LKP history, newest first. */
  lkps: LkpPoint[] | undefined;
  /** Newest first. */
  reports: Report[];
  /** The mission's SOS, newest first. */
  sos: Sos[];
  /** Opens a report in the Reports page or screen. */
  onOpenReport: (id: string) => void;
  /** The searcher whose panel is open (UC-C10), or null; a click on a searcher symbol selects one. */
  selectedSearcherId: string | null;
  /** The polygon whose Inspector is open, and how to select another or none. */
  polygonSelection: PolygonSelection;
  onSelectSearcher: (id: string | null) => void;
  /** The alerts floating over the map; the phone shows its own under the top bar. */
  alerts: ReactNode;
  /** The summary of an ended mission (Cd15); it shows while no other panel is open. */
  summary?: ReactNode;
  sightingsLoading: boolean;
  sightingsFailed: boolean;
  onRetrySightings: () => void;
  themeId: ThemeId;
  /** Without a connection, new operational actions are blocked (UC-C01). */
  online: boolean;
  /** The mission control panel is open (UC-C16). */
  controlOpen: boolean;
  onControlClose: () => void;
  /** The commander searched for a place for the mission control: the map moves there. */
  onPlaceFound: (focus: MapFocus) => void;
  /** The Sightings page asked to add a sighting: the add form opens here once, and the request is cleared. */
  addSightingRequested: boolean;
  onAddSightingHandled: () => void;
  /** A notification or an arrival asked to open this sighting: the panel shows it once, and the request is cleared. */
  sightingRequestId: string | null;
  onSightingRequestHandled: () => void;
  /** The search areas page asked to edit this polygon's boundary: the edit starts once, and the request is cleared. */
  boundaryEditRequest: BoundaryEditRequest;
}

/** The live map of one mission: polygons from the server, drawing, the panels that float on it and boundary editing. */
export function MissionWorkspace({
  provider,
  focus,
  mission,
  polygons,
  participants,
  sightings,
  lkps,
  reports,
  sos,
  onOpenReport,
  selectedSearcherId,
  onSelectSearcher,
  polygonSelection,
  alerts,
  summary,
  sightingsLoading,
  sightingsFailed,
  onRetrySightings,
  themeId,
  online,
  controlOpen,
  onControlClose,
  onPlaceFound,
  addSightingRequested,
  onAddSightingHandled,
  sightingRequestId,
  onSightingRequestHandled,
  boundaryEditRequest,
}: MissionWorkspaceProps) {
  const polygon = usePolygonEdit({ missionId: mission.id, polygons, participants, ...polygonSelection });
  const sighting = useSightingPanel(mission.id);
  const scanRoutes = useScanRoutePlan(mission.id, polygon, participants);
  const control = useEndLocated(mission, online);
  const searcherPanel = useSearcherPanel({
    missionId: mission.id,
    searcherId: selectedSearcherId,
    participants,
    polygons,
    missionEnded: isMissionEnded(mission.status),
  });
  const map = useWorkspaceMapData({
    mission,
    polygons,
    participants,
    sightings,
    lkps,
    reports,
    sos,
    selectedPolygonId: polygon.selectedId,
    editingPolygonId: polygon.editing?.polygonId ?? null,
    focusSearcherId: searcherPanel.searcher?.id ?? null,
    scanRoutes: scanRoutes.mapRoutes,
    draft: draftSpot(sighting.draftPosition, controlOpen && control.locating ? control.point : null),
  });

  const { selectPolygon, toggleAddSighting, startAddSighting, selectPoint } = useSlotSelection({
    polygon,
    sighting,
    onOpenReport,
    onSelectSearcher,
  });
  const onMapClick = useMapClick({ control, sighting, controlOpen });
  const access = useWorkspaceAccess(mission.status, online, polygon, sighting);
  const add = addActions({ access, startAddSighting });
  useAddSightingRequest({ requested: addSightingRequested, start: add.onSighting, onHandled: onAddSightingHandled });
  useSightingRequest({ id: sightingRequestId, show: sighting.show, onHandled: onSightingRequestHandled });
  useBoundaryEditRequest(boundaryEditRequest, polygon, access.canEditPolygons);

  return (
    <>
      <MissionMap
        provider={provider}
        themeId={themeId}
        data={map.data}
        initialView={map.initialView}
        onVisibleAreaChange={map.onVisibleAreaChange}
        coverageFailed={map.coverageFailed}
        measureKey={mission.id}
        focus={focus}
        onMapClick={onMapClick}
        onPolygonDrawn={access.canEditPolygons ? polygon.create : undefined}
        onPolygonSelect={selectPolygon}
        onPointSelect={selectPoint}
        add={add}
        editing={polygon.editing}
        onEditChange={polygon.changeBoundary}
      />

      {alerts}

      <CornerSlots
        mission={mission}
        provider={provider}
        control={control}
        controlOpen={controlOpen}
        onPlaceFound={onPlaceFound}
        onControlClose={onControlClose}
      />

      <SearcherSlot
        panel={searcherPanel}
        taken={!!polygon.selected || !!polygon.edit}
        onClose={() => onSelectSearcher(null)}
      />

      <WorkspacePanels
        summary={summary}
        searcherOpen={!!searcherPanel.searcher}
        mission={mission}
        participants={participants}
        polygon={polygon}
        scanRoutes={scanRoutes}
        sighting={sighting}
        sightings={sightings}
        lkps={lkps}
        sightingsLoading={sightingsLoading}
        sightingsFailed={sightingsFailed}
        onRetrySightings={onRetrySightings}
        canEditPolygons={access.canEditPolygons}
        canChangeSightings={access.canChangeSightings}
        offline={!online}
        onClosePolygon={() => selectPolygon(null)}
        onToggleAddSighting={toggleAddSighting}
      />
    </>
  );
}
