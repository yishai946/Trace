import type { MissionPolygon } from '@trace/schemas';
import { usePolygonMutations } from '../../../mission/missionQueries';
import { useDismissedStale } from '../../../mission/staleAreas/dismissed';
import { useStaleAreas } from '../../../mission/staleAreas';
import { NextWaveNotice } from '../NextWaveNotice';
import { StaleAreasNotice } from './StaleAreasNotice';

interface AreaNoticesProps {
  missionId: string;
  polygons: readonly MissionPolygon[];
  /** Whether the commander can add areas now: a live mission, a connection and a probability map. */
  canPropose: boolean;
  onPropose: () => void;
  onReplace: (ids: string[]) => void;
}

/** The one quiet notice about areas over the map: less relevant ones come before the offer of the next wave. */
export function AreaNotices({ missionId, polygons, canPropose, onPropose, onReplace }: AreaNoticesProps) {
  const stale = useStaleAreas(missionId, polygons);
  const dismissed = useDismissedStale(missionId);
  const { removeMany } = usePolygonMutations(missionId);
  if (canPropose && [...stale.keys()].some((id) => !dismissed.has(id))) {
    return (
      <StaleAreasNotice
        missionId={missionId}
        polygons={polygons.filter((polygon) => stale.has(polygon.id))}
        replaceable={[...stale].flatMap(([id, area]) => (area.replaceable ? [id] : []))}
        onReplace={onReplace}
        removeMany={removeMany}
      />
    );
  }
  return <NextWaveNotice missionId={missionId} polygons={polygons} canPropose={canPropose} onPropose={onPropose} />;
}
