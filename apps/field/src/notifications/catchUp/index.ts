import type { QueryClient } from '@tanstack/react-query';
import type { Mission, MissionPolygon, OwnParticipation, Sos } from '@trace/schemas';
import { missionKeys } from '../../mission/queries';
import { useSession } from '../../state/session';
import { useNotificationCenter } from '../center';
import { participationNotifications } from '../fromEvent';
import { missedMissionNotifications, missionBaseline } from '../missed';

/**
 * Raises what the commander did to the mission while the phone was away (events sent meanwhile are not replayed), by
 * comparing the mission just read with what the phone last knew; then that is what the phone knows.
 */
export function announceMissionChanges(queryClient: QueryClient, missionId: string, now: string): void {
  const mission = queryClient.getQueryData<Mission>(missionKeys.mission(missionId));
  if (!mission) return;
  const center = useNotificationCenter.getState();
  for (const notification of missedMissionNotifications(center.baseline, mission, now)) center.add(notification);
  center.setBaseline(missionBaseline(mission));
}

/** Raises an assignment, a move, a resume or an end made while the phone was away; call it before the session takes the new answer. */
export function announceParticipationChange(
  queryClient: QueryClient,
  missionId: string,
  after: OwnParticipation,
  now: string,
): void {
  const { participation, selfFinishing } = useSession.getState();
  const cachedPolygons = queryClient.getQueryData<MissionPolygon[]>(missionKeys.polygons(missionId));
  const center = useNotificationCenter.getState();
  for (const notification of participationNotifications(participation, after, { now, selfFinishing, cachedPolygons })) {
    center.add(notification);
  }
}

/** An SOS closed while the phone was away is not replayed: its notification is handled once the list is read again. */
export function handleClosedSos(queryClient: QueryClient, missionId: string): void {
  const center = useNotificationCenter.getState();
  for (const sos of queryClient.getQueryData<Sos[]>(missionKeys.sos(missionId)) ?? []) {
    if (sos.status !== 'active') center.handle(`sos-${sos.id}`);
  }
}
