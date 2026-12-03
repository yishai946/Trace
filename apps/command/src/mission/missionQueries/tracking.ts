import { ParticipantTrack, type TrackPoint } from '@trace/schemas';
import { useQueries, useQuery } from '@tanstack/react-query';
import { useCallback, useMemo } from 'react';
import { apiRequest } from '../../api';
import { missionKeys } from './keys';

/** A searcher's route, oldest point first (UC-C10). New points arrive as `participant.tracked`. */
export function useParticipantTrack(missionId: string, participantId: string | null) {
  return useQuery({ ...trackQuery(missionId, participantId ?? ''), enabled: participantId !== null });
}

const trackQuery = (missionId: string, participantId: string) => ({
  queryKey: missionKeys.track(missionId, participantId),
  queryFn: ({ signal }: { signal: AbortSignal }) =>
    apiRequest(`/missions/${missionId}/participants/${participantId}/track`, { schema: ParticipantTrack, signal }),
});

/**
 * The routes of several searchers at once, by participant id, for the live map. They share the cache of
 * `useParticipantTrack`, so `participant.tracked` extends them as it extends an opened route. A route that did not
 * load is left out: the map draws the others.
 */
export function useParticipantTracks(missionId: string, participantIds: readonly string[]) {
  // A stable id list keeps `combine` stable, so TanStack Query reuses the Map until a route changes.
  const idsKey = participantIds.join(',');
  const ids = useMemo(() => (idsKey ? idsKey.split(',') : []), [idsKey]);
  const combine = useCallback(
    (results: { data?: ParticipantTrack }[]) => {
      const points = new Map<string, readonly TrackPoint[]>();
      results.forEach((r, i) => {
        const id = ids[i];
        if (id && r.data) points.set(id, r.data.points);
      });
      return points;
    },
    [ids],
  );
  return useQueries({ queries: ids.map((id) => trackQuery(missionId, id)), combine });
}
