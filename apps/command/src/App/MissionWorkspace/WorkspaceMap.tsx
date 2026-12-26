import type { ThemeId } from '@trace/design';
import type { MapProvider } from '@trace/map';
import { MissionMap, type MapFocus } from '../../map/MissionMap';
import type { addActions } from './addActions';
import type { usePolygonEdit } from './usePolygonEdit';
import type { useSlotSelection } from './useSlotSelection';
import type { useWorkspaceMapData } from './useWorkspaceMapData';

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
  /** What a click on a polygon or a symbol opens. */
  slot: ReturnType<typeof useSlotSelection>;
}

/** The mission's map, wired to its data, its drawing and boundary editing. */
export function WorkspaceMap({ map, polygon, canEditPolygons, missionId, slot, ...props }: WorkspaceMapProps) {
  return (
    <MissionMap
      {...props}
      onPolygonSelect={slot.selectPolygon}
      onPointSelect={slot.selectPoint}
      data={map.data}
      initialView={map.initialView}
      onVisibleAreaChange={map.onVisibleAreaChange}
      coverageFailed={map.coverageFailed}
      probability={map.probabilityInfo}
      measureKey={missionId}
      onPolygonDrawn={canEditPolygons ? polygon.create : undefined}
      editing={polygon.editing}
      onEditChange={polygon.changeBoundary}
    />
  );
}
