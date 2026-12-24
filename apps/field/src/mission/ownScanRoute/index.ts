import { routeProgress, type LngLat } from '@trace/geo';
import type { MapScanRoute } from '@trace/map';
import { OwnScanRoute, type MissionEvent } from '@trace/schemas';
import { useQuery, type QueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { apiBaseUrl, apiRequest } from '../../api';
import { useSavedScanRoute } from '../../offline/savedPackage';
import { saveScanRoute } from '../../offline/store';
import { withSaved } from '../../offline/withSaved';
import { useSession } from '../../state/session';

export const ownScanRouteKey = (missionId: string) => ['missions', missionId, 'scan-route'] as const;

/**
 * The route the commander approved for this searcher in their polygon, or none (#688). Every version of it is saved on
 * the phone, so without a connection the route the searcher last saw shows, also after a restart (#696).
 */
export function useOwnScanRoute() {
  const token = useSession((s) => s.token);
  const missionId = useSession((s) => s.missionId);
  const query = useQuery({
    queryKey: ownScanRouteKey(missionId ?? ''),
    queryFn: ({ signal }) =>
      apiRequest(`/missions/${missionId}/participation/scan-route`, {
        baseUrl: apiBaseUrl,
        token,
        schema: OwnScanRoute,
        signal,
      }),
    enabled: !!token && !!missionId && !!apiBaseUrl,
  });
  const data = query.data;
  // Once the activity ended the phone was cleared: a later answer must not put the route back.
  const ended = useSession((s) => s.participation?.status === 'ended');
  useEffect(() => {
    if (missionId && data && !ended) void saveScanRoute(missionId, data);
  }, [missionId, data, ended]);
  return withSaved(query, useSavedScanRoute());
}

/** The own participation as it was before this event: Field keeps it in the session. */
const ownBefore = () => useSession.getState().participation;

/**
 * Keeps the searcher's route current: a new one arrives with `scan-route.assigned`, and `scan-route.stale` marks it
 * stale when another searcher joins or leaves the polygon. A new boundary of their polygon marks it stale, and a new
 * assignment can end it, so both read it again. Events sent while away are not replayed: a join reads it again too.
 * Call it before the session takes a new participation.
 */
export function applyScanRouteEvent(queryClient: QueryClient, event: MissionEvent): void {
  const key = ownScanRouteKey(event.missionId);
  const cached = queryClient.getQueryData<OwnScanRoute>(key)?.route;
  // A read still in flight was answered before this change: its late answer must not undo it.
  const cancelRead = () => void queryClient.cancelQueries({ queryKey: key, exact: true }, { revert: false });
  if (event.type === 'scan-route.assigned') {
    cancelRead();
    queryClient.setQueryData<OwnScanRoute>(key, {
      route: { polygonId: event.polygonId, stale: false, route: event.route },
    });
  } else if (event.type === 'scan-route.stale' && cached?.polygonId === event.polygonId) {
    cancelRead();
    queryClient.setQueryData<OwnScanRoute>(key, { route: { ...cached, stale: true } });
  } else if (event.type === 'polygon.saved' && cached?.polygonId === event.polygon.id) {
    void queryClient.invalidateQueries({ queryKey: key });
  } else if (event.type === 'participant.updated') {
    // Only a move or an end changes the route; a task status or a battery reading does not.
    const before = ownBefore();
    const { polygonId, status } = event.participant;
    if (before?.polygonId !== polygonId || before.status !== status)
      void queryClient.invalidateQueries({ queryKey: key });
  }
}

/**
 * How near a fix must pass a point of the route for that point to count as walked, meters (#606). Not in the spec:
 * under half the narrowest stripe spacing that a land cover gets (15 m, #604), so a step toward the next stripe does
 * not mark it as walked.
 */
export const WALKED_RADIUS_METERS = 7;

/**
 * The route to draw: only in the polygon the searcher is assigned to now, with their callsign along it. The part
 * already walked is drawn apart (#606). A route the commander's change made stale is drawn dashed until a new one is
 * approved.
 */
export function toMapScanRoutes(
  own: OwnScanRoute | undefined,
  assigned: { polygonId: string | null; callsign: number } | null,
  walked: readonly LngLat[] = [],
): MapScanRoute[] {
  const route = own?.route;
  if (!route || !assigned || route.polygonId !== assigned.polygonId) return [];
  const { participantId } = route.route;
  const { done, remaining } = routeProgress(route.route.route.coordinates, walked, WALKED_RADIUS_METERS);
  const part = (lines: LngLat[][], isWalked: boolean): MapScanRoute[] =>
    lines.length ? [{ participantId, callsign: assigned.callsign, lines, draft: route.stale, walked: isWalked }] : [];
  return [...part(done, true), ...part(remaining, false)];
}
