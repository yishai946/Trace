import { routeGuidance, type LngLat, type RouteGuidance } from '@trace/geo';
import { useMemo } from 'react';
import { useLiveFix } from '../../location/useLiveFix';
import { WALKED_MAX_ACCURACY_METERS } from '../../routeLog';
import { useWalkedPoints } from '../../routeLog/useWalkedPoints';
import { ROUTE_DEVIATION_METERS } from '../../tracking/routeDeviation';
import { WALKED_RADIUS_METERS } from '../ownScanRoute';

/**
 * A next part this far from the searcher is a break rather than the walk going on, meters. Not in the spec: more than
 * the widest stripe spacing (30 m) and the 60 m for the off-route reminder (#606) leave room for.
 */
export const BREAK_METERS = 60;
/** A turn this near is announced as coming, meters. Not in the spec. */
export const TURN_ANNOUNCE_METERS = 30;

/**
 * What to tell the searcher now along their route (#1032): worked out on the phone from the route saved there, where
 * they walked, and their newest position, so it needs no connection. Null without a route or a precise position.
 */
export function useRouteGuidance(lines: LngLat[][]): RouteGuidance | null {
  const fix = useLiveFix();
  const walked = useWalkedPoints();
  const position = fix && (fix.accuracy ?? 0) <= WALKED_MAX_ACCURACY_METERS ? fix.position : null;
  return useMemo(() => {
    if (!position || lines.length === 0) return null;
    return routeGuidance({
      lines,
      position,
      // The log is read every half minute: the newest position is part of the walk already.
      walked: [...walked, position],
      walkedRadiusMeters: WALKED_RADIUS_METERS,
      offRouteMeters: ROUTE_DEVIATION_METERS,
      breakMeters: BREAK_METERS,
      turnWithinMeters: TURN_ANNOUNCE_METERS,
    });
  }, [lines, position, walked]);
}
