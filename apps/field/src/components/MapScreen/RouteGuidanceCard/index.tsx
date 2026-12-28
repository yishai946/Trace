import { useOwnScanRoute } from '../../../mission/ownScanRoute';
import { useSession } from '../../../state/session';
import { Guidance } from './Guidance';

/** The route to guide along: the searcher's own, current, in the polygon they search now; else none. */
function useGuidedLines() {
  const polygonId = useSession((s) => s.participation?.polygonId ?? null);
  const searching = useSession((s) => s.participation?.taskStatus === 'searching');
  const route = useOwnScanRoute().data?.route;
  if (!searching || !route || route.stale || route.polygonId !== polygonId) return null;
  return route.route.route.coordinates;
}

/** The guidance card over the map while the searcher walks their scan route; nothing without one. */
export function RouteGuidanceCard() {
  const lines = useGuidedLines();
  return lines ? <Guidance lines={lines} /> : null;
}
