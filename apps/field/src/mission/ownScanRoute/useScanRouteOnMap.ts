import { useMemo } from 'react';
import { useWalkedPoints } from '../../routeLog/useWalkedPoints';
import { toMapScanRoutes, useOwnScanRoute } from '.';

/**
 * The searcher's own scan route as the map draws it (#688), with the part walked apart (#606). Worked out again only
 * when the route, the polygon or the walk changes, not on every render.
 */
export function useScanRouteOnMap(assigned: { polygonId: string | null; callsign: number } | null) {
  const scanRoute = useOwnScanRoute();
  const walked = useWalkedPoints();
  const polygonId = assigned?.polygonId ?? null;
  const callsign = assigned?.callsign ?? null;
  const lines = useMemo(
    () => toMapScanRoutes(scanRoute.data, callsign === null ? null : { polygonId, callsign }, walked),
    [scanRoute.data, polygonId, callsign, walked],
  );
  return { lines, notUpToDate: scanRoute.notUpToDate };
}
