import {
  MissionEvent,
  REALTIME_PATH,
  type ClientToServerEvents,
  type Mission,
  type OwnMessage,
  type ServerToClientEvents,
} from '@trace/schemas';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import { applySharedEvent, updateOpened, type MissionCacheShape } from '@trace/mission-cache';
import { useEffect } from 'react';
import { io, type Socket } from 'socket.io-client';
import { useAlerts } from '../alerts';
import { apiBaseUrl } from '../api';
import { followBoundaryAfterJoin } from '../notifications/boundary';
import { useNotificationCenter } from '../notifications/center';
import { announceMissionChanges, announceParticipationChange, handleClosedSos } from '../notifications/catchUp';
import { forgetRestored, restoreNotifications } from '../notifications/persistence';
import { fetchMissionPolygons, fetchOwnParticipation, missionKeys } from '../mission/queries';
import { applyScanRouteEvent, ownScanRouteKey } from '../mission/ownScanRoute';
import { upsertMessage } from '../messages/messageList';
import { fetchMissionSos } from '../sos/useMissionSos';
import { useSession } from '../state/session';
import { requestOfflineRefresh } from '../offline/refreshPackage';
import { clearOfflinePackages } from '../offline/store';
import { syncOutbox } from '../tracking';
import { onForeground } from './foreground';
import { raiseAlertFor } from './raiseAlert';

/** The events that change what the offline package holds: the mission (details, LKP, rally point, photo) and the polygons. */
const PACKAGE_EVENTS: ReadonlySet<MissionEvent['type']> = new Set([
  'mission.updated',
  'rally.changed',
  'lkp.changed',
  'polygon.saved',
  'polygon.deleted',
]);

/** The events that put a newer mission into the cache. */
const MISSION_EVENTS: ReadonlySet<MissionEvent['type']> = new Set(['mission.updated', 'lkp.changed', 'rally.changed']);

type MissionSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Wait before trying again after the server refused a connection or a join for a passing reason. */
export const RETRY_MS = 5_000;

/**
 * How many own-participation events arrived. A refetch that started before one of them answers with older data, so it
 * is dropped.
 */
let participationEvents = 0;

/** Field keeps the one mission the searcher is in (`missionKeys.mission`). */
const ownMission: MissionCacheShape = {
  patchMission: (queryClient, missionId, change) =>
    queryClient.setQueryData<Mission>(missionKeys.mission(missionId), (mission) => mission && change(mission)),
  // As before: the whole mission is put even when it is not cached yet.
  replaceMission: (queryClient, missionId, mission) =>
    queryClient.setQueryData<Mission>(missionKeys.mission(missionId), mission),
};

/** Applies a mission event to the cached data, so the screens and the map change at once. */
export function applyEvent(queryClient: QueryClient, event: MissionEvent): void {
  // A fetch of the mission still in flight was answered before this change: its late answer must not undo it. Only
  // when the change lands in the cache: a patch with nothing cached is dropped, so the first fetch must go on.
  const key = missionKeys.mission(event.missionId);
  const missionBefore = queryClient.getQueryData<Mission>(key);
  if (MISSION_EVENTS.has(event.type) && (event.type === 'mission.updated' || queryClient.getQueryData(key))) {
    void queryClient.cancelQueries({ queryKey: key, exact: true }, { revert: false });
  }
  applySharedEvent(queryClient, ownMission, event);
  raiseAlertFor(queryClient, event, missionBefore);
  applyScanRouteEvent(queryClient, event);
  switch (event.type) {
    case 'participant.updated': {
      // Only the searcher's own participation reaches Field (decision 32).
      const { id, callsign, status, polygonId, taskStatus } = event.participant;
      const before = useSession.getState().participation;
      participationEvents += 1;
      // The new polygon's reports were never pushed to this searcher: read them (UC-F11, decision 80). The polygons
      // too: their searcher counts now include or leave out this searcher.
      if (before?.status !== status || before.polygonId !== polygonId) {
        void queryClient.invalidateQueries({ queryKey: missionKeys.reports(event.missionId) });
        void queryClient.invalidateQueries({ queryKey: missionKeys.polygons(event.missionId) });
      }
      useSession.getState().updateParticipation({ id, callsign, status, polygonId, taskStatus });
      return;
    }
    case 'message.received':
      // A message sent to this searcher; one sent while offline is read after the next join (decision 77).
      updateOpened<OwnMessage>(
        queryClient,
        missionKeys.messages(event.missionId),
        (list) => list && upsertMessage(list, event.message),
      );
      return;
    case 'polygon.saved':
    case 'polygon.deleted':
      void queryClient.invalidateQueries({ queryKey: missionKeys.polygons(event.missionId) });
      return;
    default:
      // Handled by applySharedEvent, for the commander only, or the searcher's own position, which Field already knows.
      return;
  }
}

/**
 * Keeps the searcher's mission live over the realtime channel (UC-C04, UC-C05): joins it with the session token, and
 * applies the commander's changes to the LKP, the rally point, the details and the polygons, and the reports of the
 * searcher's polygon. After every join,
 * including after a lost connection, it refetches the mission, since events sent while away are not replayed. An
 * expired session signs the searcher out; other refusals are tried again.
 */
export function useMissionLive(): void {
  const queryClient = useQueryClient();
  const token = useSession((s) => s.token);
  const missionId = useSession((s) => s.missionId);

  // What was announced about a mission is not shown over another (a token refresh keeps it: nothing replays it).
  useEffect(() => {
    // The saved notifications are read again for the next mission, or when this one is shown again.
    if (missionId) void restoreNotifications(missionId);
    return () => {
      useAlerts.getState().clearMission();
      forgetRestored();
      useNotificationCenter.getState().clearMission();
    };
  }, [missionId]);

  useEffect(() => {
    if (!token || !missionId || !apiBaseUrl) return;
    const socket: MissionSocket = io(apiBaseUrl, {
      path: REALTIME_PATH,
      auth: { token },
      // React Native has no cookies to share: the token is the session, and WebSocket needs no long-polling fallback.
      transports: ['websocket'],
    });
    let closed = false;
    const controller = new AbortController();
    // The saved copy follows the server; a failure waits for the next event or reconnect.
    const refreshPackage = () => void requestOfflineRefresh({ missionId, token, signal: controller.signal });
    let retry: ReturnType<typeof setTimeout> | undefined;
    const later = (action: () => void) => {
      clearTimeout(retry);
      retry = setTimeout(action, RETRY_MS);
    };
    // The updates the commander made while the phone was away; events sent meanwhile are not replayed.
    const download = () => {
      if (closed) return;
      void queryClient.invalidateQueries({ queryKey: missionKeys.mission(missionId) });
      // The mission itself is read at once, also when no screen watches it, to tell what changed while away.
      const missionRead = queryClient.refetchQueries({ queryKey: missionKeys.mission(missionId), exact: true });
      // What the commander did while the phone was away (a pause, an end, a new LKP) is told once it is read.
      void Promise.all([restoreNotifications(missionId), missionRead]).then(
        () => !closed && announceMissionChanges(queryClient, missionId, new Date().toISOString()),
        () => undefined,
      );
      // Edits made while the phone was offline are not replayed: bring the saved package up to date (UC-F03).
      refreshPackage();
      // An SOS sent or closed while away is not replayed either.
      // The list is fetched here, not only invalidated: with no SOS screen open nothing would refetch it.
      void queryClient
        .fetchQuery({
          queryKey: missionKeys.sos(missionId),
          queryFn: ({ signal }) => fetchMissionSos(missionId, token, signal),
          staleTime: 0,
        })
        .then(
          () => !closed && handleClosedSos(queryClient, missionId),
          () => undefined,
        );
      // A message sent while away is not replayed either (decision 77).
      void queryClient.invalidateQueries({ queryKey: missionKeys.messages(missionId) });
      void queryClient.invalidateQueries({ queryKey: ownScanRouteKey(missionId) });
      // An assignment made while away is not replayed either. The answer is dropped if the screen closed, the
      // mission changed or a live event came first (it is newer). A failure waits for the next reconnect.
      const seen = participationEvents;
      const current = () => !closed && seen === participationEvents && useSession.getState().missionId === missionId;
      const ownRead = fetchOwnParticipation(missionId, token);
      ownRead.then(
        (own) => {
          if (!current()) return;
          announceParticipationChange(queryClient, missionId, own, new Date().toISOString());
          useSession.getState().updateParticipation(own);
        },
        () => undefined,
      );
      // A boundary redrawn while away is not replayed either: read the polygons again, for the map and the news.
      const polygonsRead = queryClient.fetchQuery({
        queryKey: missionKeys.polygons(missionId),
        queryFn: ({ signal }) => fetchMissionPolygons(missionId, token, signal),
        staleTime: 0,
      });
      void Promise.all([ownRead, polygonsRead, restoreNotifications(missionId)]).then(
        ([own, polygons]) => current() && followBoundaryAfterJoin(polygons, own, new Date().toISOString()),
        () => undefined,
      );
    };
    const join = () =>
      socket.emit('mission:join', { missionId }, (result) => {
        if (result.ok) {
          // What was saved offline goes up first, then the updates come down (UC-S03). a failed upload does not hold the download back.
          void syncOutbox()
            .catch(() => undefined)
            .then(download);
        } else if (result.code === 'NOT_FOUND') {
          // The searcher is no longer in this mission: the map then offers to join one.
          useSession.getState().setMissionId(null);
          // The missing person's details do not stay on the phone of a searcher who left the mission.
          void clearOfflinePackages().catch(() => undefined);
        } else {
          later(join);
        }
      });
    // A phone back from a pocket may not know yet that the connection is gone: read again without waiting for it.
    const stopForeground = onForeground(download);
    socket.on('connect', join);
    // A refusal from the server is not retried by Socket.IO itself.
    socket.on('connect_error', (error) => {
      if (error.message === 'UNAUTHENTICATED') void useSession.getState().signOut();
      else later(() => socket.connect());
    });
    socket.on('mission:event', (raw) => {
      const event = MissionEvent.safeParse(raw);
      if (!event.success || event.data.missionId !== missionId) return;
      applyEvent(queryClient, event.data);
      if (PACKAGE_EVENTS.has(event.data.type)) refreshPackage();
    });
    // The server closed the connection (a restart): Socket.IO does not reconnect on its own.
    socket.on('disconnect', (reason) => {
      if (reason === 'io server disconnect') socket.connect();
    });
    return () => {
      closed = true;
      controller.abort();
      clearTimeout(retry);
      stopForeground();
      socket.disconnect();
    };
  }, [token, missionId, queryClient]);
}
