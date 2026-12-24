import { MISSION_PAUSED_MESSAGE } from '@trace/domain';
import type { QueryClient } from '@tanstack/react-query';
import type { Mission, MissionEvent, MissionPolygon, OwnMessage } from '@trace/schemas';
import { useAlerts } from '../../alerts';
import { alertFromEvent, type AlertContext } from '../../alerts/fromEvent';
import { missionKeys } from '../../mission/queries';
import { followOwnBoundary, forgetOtherBoundary } from '../../notifications/boundary';
import { useNotificationCenter } from '../../notifications/center';
import { notificationsFromEvent } from '../../notifications/fromEvent';
import { baselineAfterEvent } from '../../notifications/missed';
import { useSession } from '../../state/session';

/** Remembers the own polygon's boundary as a live event left it: a move, or the polygon saved. */
function followBoundary(event: MissionEvent, context: AlertContext, announced: boolean): void {
  if (event.type === 'participant.updated') forgetOtherBoundary(event.participant.polygonId);
  const polygon =
    event.type === 'polygon.saved'
      ? event.polygon.id === context.ownPolygonId && event.polygon
      : event.type === 'participant.updated' &&
        context.cachedPolygons?.find((p) => p.id === event.participant.polygonId);
  if (polygon) followOwnBoundary(polygon, new Date().toISOString(), announced);
}

/**
 * The in-app alerts (an SOS sent to this searcher, a message, a new LKP, a change of the details or of their polygon)
 * and the notifications of the page, which also hold what the commander did to the searcher and to the mission.
 * `missionBefore` is the mission as the phone had it before the event changed it.
 */
export function raiseAlertFor(queryClient: QueryClient, event: MissionEvent, missionBefore: Mission | undefined): void {
  const { participation, selfFinishing } = useSession.getState();
  const messages = queryClient.getQueryData<OwnMessage[]>(missionKeys.messages(event.missionId));
  const context = {
    ownParticipantId: participation?.id,
    ownPolygonId: participation?.polygonId,
    knownMessageIds: new Set(messages?.map((message) => message.id)),
    cachedPolygons: queryClient.getQueryData<MissionPolygon[]>(missionKeys.polygons(event.missionId)),
  };
  // A resumed mission ends the pause, so its "stop searching" message must not stay on screen next to the new one.
  if (event.type === 'mission.updated' && event.mission.status === 'active') {
    useAlerts.getState().dismissText(MISSION_PAUSED_MESSAGE);
  }
  const alert = alertFromEvent(event, context);
  const center = useNotificationCenter.getState();
  if (alert && 'raise' in alert) useAlerts.getState().raise(alert.raise);
  else if (alert) {
    useAlerts.getState().dismiss(alert.dismiss);
    // What the alert announced is over (a closed SOS): its notification is handled.
    center.handle(alert.dismiss);
  }
  const notifications = notificationsFromEvent(event, {
    ...context,
    now: new Date().toISOString(),
    participation,
    selfFinishing,
    missionStatus: missionBefore?.status,
  });
  for (const notification of notifications) center.add(notification);
  followBoundary(
    event,
    context,
    notifications.some((n) => n.kind === 'boundary'),
  );
  // What the phone knows of the mission now, from the event itself (the cache may not hold the mission yet): the next
  // read tells what changed after this.
  const baseline = baselineAfterEvent(event, center.baseline);
  if (baseline) center.setBaseline(baseline);
}
