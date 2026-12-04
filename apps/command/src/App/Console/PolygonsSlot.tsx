import type { MissionPolygon } from '@trace/schemas';
import { PolygonsPage } from '../../pages/PolygonsPage';
import type { MissionData } from './useMissionData';

/** The search areas page with the mission's polygons and searchers; a failure of either reloads both. */
export function PolygonsSlot({
  data,
  onOpen,
  phone,
}: {
  data: MissionData;
  onOpen: (polygon: MissionPolygon) => void;
  phone?: boolean;
}) {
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
      phone={phone}
    />
  );
}
