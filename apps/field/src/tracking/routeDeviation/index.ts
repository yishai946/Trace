import { distanceToRouteMeters, TRACK_MAX_ACCURACY_METERS } from '@trace/geo';
import { OwnScanRoute } from '@trace/schemas';
import { create } from 'zustand';
import { loadStep } from '../../offline/store';
import { useSession } from '../../state/session';
import type { Fix } from '../trackPoints';

/**
 * How far from their route a searcher must be for a reminder, meters (#606). TBD in the spec: twice the widest stripe
 * spacing (#604), so walking around an obstacle or checking beside the stripe does not raise it.
 */
export const ROUTE_DEVIATION_METERS = 60;

/** Back on the route: nearer than this clears the reminder, so a searcher walking at the edge is not told again. */
export const BACK_ON_ROUTE_METERS = 30;

/** `showing` until the searcher dismisses it or returns; `dismissed` until they return, so it shows once a time. */
export type RouteReminder = 'none' | 'showing' | 'dismissed';

export const useRouteReminder = create<{ reminder: RouteReminder; dismiss: () => void }>((set) => ({
  reminder: 'none',
  dismiss: () => set((s) => ({ reminder: s.reminder === 'showing' ? 'dismissed' : s.reminder })),
}));

/** The reminder after a fix this far from the route: raised once on leaving it, cleared on coming back. */
export function nextReminder(reminder: RouteReminder, distanceMeters: number): RouteReminder {
  if (distanceMeters <= BACK_ON_ROUTE_METERS) return 'none';
  if (distanceMeters > ROUTE_DEVIATION_METERS && reminder === 'none') return 'showing';
  return reminder;
}

const set = (reminder: RouteReminder) => useRouteReminder.setState({ reminder });

// Another mission, another polygon or another session starts with no reminder.
useSession.subscribe((now, before) => {
  if (
    now.token !== before.token ||
    now.missionId !== before.missionId ||
    now.participation?.polygonId !== before.participation?.polygonId
  ) {
    set('none');
  }
});

/** Searching in this polygon now: a pause or a move during a read must not set the reminder. */
const searchingIn = (missionId: string, polygonId: string | null) => {
  const { missionId: current, participation } = useSession.getState();
  return (
    current === missionId &&
    participation?.status === 'assigned' &&
    participation.taskStatus === 'searching' &&
    participation.polygonId === polygonId
  );
};

/**
 * Judges the newest precise fix against the searcher's route saved on the phone, so the reminder needs no connection
 * (#606). Only while Searching in the route's polygon, and never by a route that is no longer current. A pause keeps
 * the reminder as it is, so a dismissed one does not come back on resuming. A gentle reminder, not an alert: the
 * searcher in the field knows the ground better.
 */
export async function noteRouteDeviation(fixes: Fix[]): Promise<void> {
  const { missionId, participation } = useSession.getState();
  const polygonId = participation?.polygonId ?? null;
  if (!missionId || !searchingIn(missionId, polygonId)) return;
  // A coarse fix can jump far from where the searcher is: it neither raises nor clears the reminder.
  const newest = fixes
    .filter((fix) => fix.coords.accuracy == null || fix.coords.accuracy <= TRACK_MAX_ACCURACY_METERS)
    .reduce<Fix | null>((best, fix) => (!best || fix.timestamp > best.timestamp ? fix : best), null);
  if (!newest) return;
  const route = (await loadStep(missionId, 'scanRoute', OwnScanRoute))?.route;
  if (!searchingIn(missionId, polygonId)) return;
  if (!route || route.stale || route.polygonId !== polygonId) {
    set('none');
    return;
  }
  const distance = distanceToRouteMeters(
    [newest.coords.longitude, newest.coords.latitude],
    route.route.route.coordinates,
  );
  set(nextReminder(useRouteReminder.getState().reminder, distance));
}
