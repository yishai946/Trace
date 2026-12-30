import { useOwnScanRoute } from '../../../mission/ownScanRoute';
import { useSession } from '../../../state/session';

/** The route to guide along: the searcher's own, current, in the polygon they search now; else none. */
export function useGuidedLines() {
  const polygonId = useSession((s) => s.participation?.polygonId ?? null);
  const searching = useSession((s) => s.participation?.taskStatus === 'searching');
  const route = useOwnScanRoute().data?.route;
  if (!searching || !route || route.stale || route.polygonId !== polygonId) return null;
  return route.route.route.coordinates;
}
