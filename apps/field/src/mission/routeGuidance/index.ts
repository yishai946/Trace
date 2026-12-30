import { routeGuidance, type GuidanceState, type LngLat, type RouteGuidance } from '@trace/geo';
import { useMemo, useState } from 'react';
import { useLiveFix } from '../../location/useLiveFix';
import type { CurrentFix } from '../../location/useCurrentFix';
import { WALKED_MAX_ACCURACY_METERS } from '../../routeLog';
import { useWalkedPoints } from '../../routeLog/useWalkedPoints';
import { WALKED_RADIUS_METERS } from '../ownScanRoute';
import { pushFix, smoothedPosition } from './smoothing';

/**
 * How far from their route a searcher must be to be told so, meters (#606). TBD in the spec: twice the widest stripe
 * spacing (#604), so walking around an obstacle or checking beside the stripe does not raise it.
 */
export const ROUTE_DEVIATION_METERS = 60;

/** Back on the route: nearer than this, so a searcher walking at the edge is not told again and again. */
export const BACK_ON_ROUTE_METERS = 30;

/**
 * A next part this far from the searcher is a break rather than the walk going on, meters. Not in the spec: more than
 * the widest stripe spacing (30 m) and the 60 m for the off-route reminder (#606) leave room for.
 */
export const BREAK_METERS = 60;
/** A turn this near is announced as coming, meters. Not in the spec. */
export const TURN_ANNOUNCE_METERS = 30;

/** The newest precise fixes, so the guidance follows their mean and not one jumpy fix (#1032). */
function useRecentFixes(): CurrentFix[] {
  const fix = useLiveFix();
  const [recent, setRecent] = useState<CurrentFix[]>([]);
  const [seen, setSeen] = useState<CurrentFix | null>(null);
  // Adjusted while rendering, when a new fix arrives: no effect and no second render with stale fixes.
  if (fix !== seen) {
    setSeen(fix);
    if (!fix) setRecent([]);
    else if ((fix.accuracy ?? 0) <= WALKED_MAX_ACCURACY_METERS) setRecent(pushFix(recent, fix));
  }
  return recent;
}

/**
 * What to tell the searcher now along their route (#1032): worked out on the phone from the route saved there, where
 * they walked, and the mean of their newest positions, so it needs no connection. Null without a route or a precise
 * position.
 */
export function useRouteGuidance(lines: LngLat[][]): RouteGuidance | null {
  const position = smoothedPosition(useRecentFixes());
  const lng = position?.[0];
  const lat = position?.[1];
  const walked = useWalkedPoints();
  // The state shown last, so leaving and returning to the route has a margin and the card does not flip at its edge.
  const [previous, setPrevious] = useState<GuidanceState | null>(null);
  const guidance = useMemo(() => {
    if (lng === undefined || lat === undefined || lines.length === 0) return null;
    return routeGuidance({
      lines,
      position: [lng, lat],
      // The log is read every half minute: the newest position is part of the walk already.
      walked: [...walked, [lng, lat]],
      walkedRadiusMeters: WALKED_RADIUS_METERS,
      offRouteMeters: ROUTE_DEVIATION_METERS,
      backOnRouteMeters: BACK_ON_ROUTE_METERS,
      breakMeters: BREAK_METERS,
      turnWithinMeters: TURN_ANNOUNCE_METERS,
      previous,
    });
  }, [lines, lng, lat, walked, previous]);
  const state = guidance?.state ?? null;
  if (state !== previous) setPrevious(state);
  return guidance;
}
