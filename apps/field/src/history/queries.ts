import { isMissionEnded } from '@trace/domain';
import { ActivitySummary, MissionList, OwnActivity } from '@trace/schemas';
import { useQuery } from '@tanstack/react-query';
import { apiBaseUrl, apiRequest } from '../api';
import { useSession } from '../state/session';

export const historyKeys = {
  missions: ['history', 'missions'] as const,
  activity: (missionId: string) => ['history', 'activity', missionId] as const,
  summary: (missionId: string) => ['history', 'summary', missionId] as const,
};

/**
 * The searcher's history, newest first (UC-F17): the missions that ended, and those they left or were removed from
 * while they go on (UC-F15).
 */
export function useHistoryMissions() {
  const token = useSession((s) => s.token);
  return useQuery({
    queryKey: historyKeys.missions,
    queryFn: ({ signal }) => apiRequest('/missions', { baseUrl: apiBaseUrl, token, schema: MissionList, signal }),
    select: (missions) =>
      missions.filter((mission) => isMissionEnded(mission.status) || mission.myParticipationStatus === 'ended'),
    enabled: !!token && !!apiBaseUrl,
  });
}

/** What the searcher did in one mission of their history: their own participation, reports and sightings (UC-F17). */
export function useOwnActivity(missionId: string) {
  const token = useSession((s) => s.token);
  return useQuery({
    queryKey: historyKeys.activity(missionId),
    queryFn: ({ signal }) =>
      apiRequest(`/missions/${missionId}/my-activity`, { baseUrl: apiBaseUrl, token, schema: OwnActivity, signal }),
    enabled: !!token && !!apiBaseUrl,
  });
}

/** The searcher's own activity, summed up once it ended (Fm13); the mission may still be active. */
export function useActivitySummary(missionId: string) {
  const token = useSession((s) => s.token);
  return useQuery({
    queryKey: historyKeys.summary(missionId),
    queryFn: ({ signal }) =>
      apiRequest(`/missions/${missionId}/my-activity/summary`, {
        baseUrl: apiBaseUrl,
        token,
        schema: ActivitySummary,
        signal,
      }),
    enabled: !!token && !!apiBaseUrl,
    // A searcher who joins again and ends again must not be shown the earlier numbers.
    gcTime: 0,
  });
}
