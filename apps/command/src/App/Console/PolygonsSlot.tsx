import type { Mission, MissionPolygon } from '@trace/schemas';
import { PolygonsPage } from '../../pages/PolygonsPage';
import type { ConsoleNav } from './useConsoleNav';
import type { MissionData } from './useMissionData';
import { usePolygonPriorities } from '../../mission/polygonPriority';
import { usePolygonRowActions } from './usePolygonRowActions';

interface PolygonsSlotProps {
  mission: Mission;
  /** Connected, and the mission is live: the rows' actions can run. */
  operational: boolean;
  data: MissionData;
  nav: ConsoleNav;
  onOpen: (polygon: MissionPolygon) => void;
  phone?: boolean;
}

/** The search areas page with the mission's polygons, searchers and row actions; a failure of either list reloads both. */
export function PolygonsSlot({ mission, operational, data, nav, onOpen, phone }: PolygonsSlotProps) {
  const { actions, error } = usePolygonRowActions(mission, operational, (polygon) => {
    // The map opens on the polygon, then starts editing its boundary.
    onOpen(polygon);
    nav.openPolygonBoundary(polygon.id);
  });
  const priorities = usePolygonPriorities(mission.id, data.polygons.data);
  return (
    <PolygonsPage
      polygons={data.polygons.data}
      participants={data.participants.data}
      loadFailed={data.polygons.isError || data.participants.isError}
      onRetry={() => {
        void data.polygons.refetch();
        void data.participants.refetch();
      }}
      onOpen={onOpen}
      actions={actions}
      actionError={error}
      phone={phone}
      priorities={priorities}
    />
  );
}
