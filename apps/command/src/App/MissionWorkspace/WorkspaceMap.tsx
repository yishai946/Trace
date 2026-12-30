import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import { MissionMap, type MapFocus } from '../../map/MissionMap';
import { usePendingPolygons } from '../../mission/missionQueries';
import type { addActions } from './addActions';
import type { usePolygonEdit } from './usePolygonEdit';
import type { useSlotSelection } from './useSlotSelection';
import type { AreaProposals } from './useAreaProposals';
import type { useWorkspaceMapData } from './useWorkspaceMapData';
import { isPendingArea, withPendingAreas } from './withPendingAreas';

type MissionMapProps = Parameters<typeof MissionMap>[0];

interface WorkspaceMapProps {
  provider: MapProvider;
  themeId: ThemeId;
  focus: MapFocus | null;
  missionId: string;
  map: ReturnType<typeof useWorkspaceMapData>;
  polygon: ReturnType<typeof usePolygonEdit>;
  canEditPolygons: boolean;
  add: ReturnType<typeof addActions>;
  onMapClick: MissionMapProps['onMapClick'];
  onShowBasis: (() => void) | undefined;
  /** What a click on a polygon or a symbol opens. */
  slot: ReturnType<typeof useSlotSelection>;
  /** The smart split: its areas can be marked on the map and their borders moved there. */
  split: AreaProposals['smartSplit'];
}

/** The mission's map, wired to its data, its drawing and boundary editing. */
export function WorkspaceMap({ map, polygon, canEditPolygons, missionId, slot, split, ...props }: WorkspaceMapProps) {
  const pending = usePendingPolygons(missionId);
  return (
    <MissionMap
      {...props}
      onPolygonSelect={(id) => {
        if (!isPendingArea(id)) slot.selectPolygon(id);
      }}
      onPointSelect={slot.selectPoint}
      data={withPendingAreas(map.data, pending)}
      initialView={map.initialView}
      onVisibleAreaChange={map.onVisibleAreaChange}
      coverageFailed={map.coverageFailed}
      probability={map.probabilityInfo}
      measureKey={missionId}
      onPolygonDrawn={canEditPolygons ? polygon.create : undefined}
      onDraftSelect={split.open && !split.editing ? split.pick : undefined}
      editing={polygon.editing ?? split.mapEditing}
      onEditChange={polygon.editing ? polygon.changeBoundary : split.changeBorder}
    />
  );
}
