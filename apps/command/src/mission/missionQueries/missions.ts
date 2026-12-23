import type { LngLat } from '@trace/geo';
import {
  Mission,
  MissionList,
  MissionOverviewList,
  type CreateMissionBody,
  type EndMissionLocatedBody,
  type StopMissionBody,
  type UpdateMissionDetailsBody,
} from '@trace/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../../api';
import { replaceById } from '@trace/mission-cache';
import { missionKeys, reloadIfMissionEnded } from './keys';

/** How often the list of missions is read again while the console is open. */
const MISSIONS_REFRESH_MS = 30_000;

export function useMissions() {
  return useQuery({
    queryKey: missionKeys.all,
    queryFn: ({ signal }) => apiRequest('/missions', { schema: MissionList, signal }),
    // A mission made in another window of the same account has no live event: the list is read again from time to time.
    refetchInterval: MISSIONS_REFRESH_MS,
  });
}

/** The searcher count and Coverage of each mission, for the list; read again with it. Off while the list is not shown. */
export function useMissionOverviews(enabled: boolean) {
  return useQuery({
    queryKey: missionKeys.overview,
    queryFn: ({ signal }) => apiRequest('/missions/overview', { schema: MissionOverviewList, signal }),
    enabled,
    refetchInterval: MISSIONS_REFRESH_MS,
  });
}

/** Uploads the missing person's photo, when one was chosen. The saved mission stands even if the photo fails. */
async function withPhoto(saved: Mission, photo: File | null): Promise<{ mission: Mission; photoFailed: boolean }> {
  if (!photo) return { mission: saved, photoFailed: false };
  try {
    const mission = await apiRequest(`/missions/${saved.id}/photo`, { method: 'PUT', body: photo, schema: Mission });
    return { mission, photoFailed: false };
  } catch {
    return { mission: saved, photoFailed: true };
  }
}

/**
 * Creates a mission (UC-C02), then uploads the missing person's photo when there is one. The mission exists even if
 * the photo fails; `photoFailed` tells the caller to say so.
 */
export function useCreateMission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ body, photo }: { body: CreateMissionBody; photo: File | null }) =>
      withPhoto(await apiRequest('/missions', { method: 'POST', body, schema: Mission }), photo),
    onSuccess: ({ mission }) => {
      // The new mission opens at once, before the list is fetched again.
      queryClient.setQueryData<Mission[]>(missionKeys.all, (list) => [mission, ...(list ?? [])]);
      return queryClient.invalidateQueries({ queryKey: missionKeys.all });
    },
  });
}

/**
 * Saves the mission and missing-person details (UC-C03), then uploads the new photo when one was chosen. The details
 * are saved even if the photo fails; `photoFailed` tells the caller to say so. The saved mission replaces the cached one.
 */
export function useUpdateMissionDetails(missionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ body, photo }: { body: UpdateMissionDetailsBody; photo: File | null }) =>
      withPhoto(await apiRequest(`/missions/${missionId}/details`, { method: 'PUT', body, schema: Mission }), photo),
    onSuccess: ({ mission }) => {
      queryClient.setQueryData<Mission[]>(missionKeys.all, replaceById(mission));
      return queryClient.invalidateQueries({ queryKey: missionKeys.all });
    },
    onError: reloadIfMissionEnded(queryClient),
  });
}

/** Moves the mission's rally point (UC-C05). The saved mission replaces the cached one at once. */
export function useUpdateRallyPoint(missionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (coordinates: LngLat) =>
      apiRequest(`/missions/${missionId}/rally-point`, {
        method: 'PUT',
        body: { rallyPoint: { type: 'Point', coordinates } },
        schema: Mission,
      }),
    onSuccess: (mission) => {
      queryClient.setQueryData<Mission[]>(missionKeys.all, replaceById(mission));
      return queryClient.invalidateQueries({ queryKey: missionKeys.all });
    },
  });
}

/** Ends the mission because the missing person was located (UC-C16). The saved mission replaces the cached one. */
export function useEndMissionLocated(missionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: EndMissionLocatedBody) =>
      apiRequest(`/missions/${missionId}/end-located`, { method: 'POST', body, schema: Mission }),
    onSuccess: (mission) => {
      queryClient.setQueryData<Mission[]>(missionKeys.all, replaceById(mission));
      // The open tasks finished and the searchers got a message: refresh them with the mission.
      return queryClient.invalidateQueries();
    },
  });
}

/** Ends the mission by stopping the search (UC-C17). The saved mission replaces the cached one. */
export function useStopMission(missionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: StopMissionBody) =>
      apiRequest(`/missions/${missionId}/stop`, { method: 'POST', body, schema: Mission }),
    onSuccess: (mission) => {
      queryClient.setQueryData<Mission[]>(missionKeys.all, replaceById(mission));
      return queryClient.invalidateQueries();
    },
  });
}

/** Pauses or resumes the mission (UC-C15). The saved mission replaces the cached one; searchers' tasks changed with it. */
export function useMissionPause(missionId: string, action: 'pause' | 'resume') {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest(`/missions/${missionId}/${action}`, { method: 'POST', schema: Mission }),
    onSuccess: (mission) => {
      queryClient.setQueryData<Mission[]>(missionKeys.all, replaceById(mission));
      return queryClient.invalidateQueries();
    },
  });
}
