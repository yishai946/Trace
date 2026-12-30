import type {
  Message,
  Mission,
  MissionEvent,
  MissionPolygon,
  Participant,
  Sighting,
  TimelineEvent,
} from '@trace/schemas';
import type { QueryClient } from '@tanstack/react-query';
import { refreshCoverageCells } from './coverageRefresh';
import { upsertPolygonSoon } from './polygonBatch';
import {
  addOnce,
  applySharedEvent,
  patchById,
  prepend,
  removeById,
  replaceById,
  updateOpened,
  upsertById,
  type ListUpdate,
  type MissionCacheShape,
} from '@trace/mission-cache';
import { OFFLINE_AFTER_MS } from '@trace/domain';
import { missionKeys } from '../mission/missionQueries';

const later = (a: string | null, b: string) => (a && Date.parse(a) > Date.parse(b) ? a : b);
const isRecent = (iso: string) => Date.now() - Date.parse(iso) <= OFFLINE_AFTER_MS;

/** Command keeps every mission in one list (`missionKeys.all`). */
const missionList: MissionCacheShape = {
  patchMission: (queryClient, missionId, change) =>
    queryClient.setQueryData<Mission[]>(missionKeys.all, patchById(missionId, change)),
  replaceMission: (queryClient, missionId, mission) =>
    queryClient.setQueryData<Mission[]>(
      missionKeys.all,
      patchById(missionId, () => mission),
    ),
};

// The sort is stable, so events of the same instant keep their arrival order, as the API orders them by recording order.
const byOccurrence = (list: TimelineEvent[], event: TimelineEvent) =>
  [...list, event].sort((a, b) => Date.parse(a.occurredAt) - Date.parse(b.occurredAt));

/** The events of the lists that open with their screen: the Timeline and the messages. */
function applyFeedEvent(queryClient: QueryClient, event: MissionEvent) {
  const { missionId } = event;
  switch (event.type) {
    case 'timeline.recorded':
      updateOpened(queryClient, missionKeys.timeline(missionId), addOnce(event.event, byOccurrence));
      return;
    case 'message.sent':
      updateOpened(queryClient, missionKeys.messages(missionId), addOnce(event.message, prepend));
      // A move is asked for and taken back by a message (decision 140).
      void queryClient.invalidateQueries({ queryKey: missionKeys.moves(missionId) });
      return;
    case 'message.receipt': {
      const { recipient } = event;
      // A confirmation carries out a move, and a delivery or a reading is shown beside a pending one.
      void queryClient.invalidateQueries({ queryKey: missionKeys.moves(missionId) });
      queryClient.setQueryData<Message[]>(
        missionKeys.messages(missionId),
        patchById(event.messageId, (message) => ({
          ...message,
          recipients: message.recipients.map((r) => (r.participantId === recipient.participantId ? recipient : r)),
        })),
      );
      return;
    }
  }
}

/**
 * A list fetch still in flight may have been answered before the change just applied: its late answer must not undo
 * it, so it is dropped and the list is read again.
 */
function dropLateAnswer(queryClient: QueryClient, queryKey: readonly unknown[]) {
  if (!queryClient.isFetching({ queryKey, exact: true })) return;
  void queryClient
    .cancelQueries({ queryKey, exact: true }, { revert: false })
    .then(() => queryClient.invalidateQueries({ queryKey, exact: true }));
}

/** The events of what the map shows: the mission, its polygons, sightings and searchers. */
function applyMapEvent(queryClient: QueryClient, event: MissionEvent) {
  const { missionId } = event;
  const participants = (update: ListUpdate<Participant>) =>
    queryClient.setQueryData<Participant[]>(missionKeys.participants(missionId), update);
  switch (event.type) {
    case 'polygon.saved':
      upsertPolygonSoon(queryClient, missionId, event.polygon);
      // The server sends the polygon again whenever its covered cells grew: draw the new cells.
      refreshCoverageCells(queryClient, missionId);
      // A new boundary marks its approved scan routes as not current (#605).
      void queryClient.invalidateQueries({ queryKey: missionKeys.scanRoutes(missionId, event.polygon.id) });
      return;
    case 'scan-routes.saved':
      queryClient.setQueryData(missionKeys.scanRoutes(missionId, event.scanRoutes.polygonId), event.scanRoutes);
      return;
    case 'polygon.deleted':
      queryClient.setQueryData<MissionPolygon[]>(missionKeys.polygons(missionId), removeById(event.polygonId));
      return;
    case 'sighting.saved':
      queryClient.setQueryData<Sighting[]>(missionKeys.sightings(missionId), upsertById(event.sighting));
      // An included clue is an input of the probability map (UC-C29).
      void queryClient.invalidateQueries({ queryKey: missionKeys.probability(missionId) });
      return;
    case 'lkp.changed':
      // The mission's LKP is patched by applySharedEvent; whether a sighting is suggested depends on it, so refetch
      // them instead of patching by hand.
      void queryClient.invalidateQueries({ queryKey: missionKeys.lkps(missionId) });
      // A moved last known point makes the probability map out of date: reading it now shows it is being made again.
      void queryClient.invalidateQueries({ queryKey: missionKeys.probability(missionId) });
      void queryClient.invalidateQueries({ queryKey: missionKeys.sightings(missionId) });
      return;
    case 'mission.updated':
      // The profile is an input of the probability map.
      void queryClient.invalidateQueries({ queryKey: missionKeys.probability(missionId) });
      return;
    case 'participant.moved':
      participants(
        // A position is an update, so a searcher shown as Offline is online again (UC-C10, decision 13).
        patchById(event.participantId, (p) => ({
          ...p,
          position: event.position,
          positionAt: event.positionAt,
          lastUpdateAt: later(p.lastUpdateAt, event.positionAt),
          // A late batch of old fixes does not bring a searcher back online.
          offline: p.offline && !isRecent(event.positionAt),
        })),
      );
      return;
    case 'participant.connectivity':
      participants(patchById(event.participantId, (p) => ({ ...p, offline: event.offline })));
      dropLateAnswer(queryClient, missionKeys.participants(missionId));
      return;
    case 'participant.updated':
      participants(replaceById(event.participant));
      dropLateAnswer(queryClient, missionKeys.participants(missionId));
      // An assignment change marks the scan routes of both polygons as not current.
      void queryClient.invalidateQueries({ queryKey: ['missions', missionId, 'scan-routes'] });
      return;
    case 'probability.updated':
      // The map holds thousands of cells: the event only says there is a new version, which is read again.
      void queryClient.invalidateQueries({ queryKey: missionKeys.probability(missionId) });
      return;
    case 'participant.joined':
      // Refetched, not patched: a fetch in flight may have read the list before the searcher joined.
      void queryClient.invalidateQueries({ queryKey: missionKeys.participants(missionId) });
      return;
  }
}

/**
 * Applies one event to the cached mission data, so the screens update without a refetch. `message.received` is for
 * searchers only: Command never joins a searcher's room.
 */
export function applyEvent(queryClient: QueryClient, event: MissionEvent) {
  applySharedEvent(queryClient, missionList, event);
  applyMapEvent(queryClient, event);
  applyFeedEvent(queryClient, event);
}
