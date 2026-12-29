import {
  AdminCommander,
  AdminCommanderList,
  AdminMissionPage,
  AdminMissionRef,
  AdminStats,
  type CreateCommanderBody,
  type CreateMissionBody,
  type AdminMissionsQuery,
  type AdminStatsQuery,
} from '@trace/schemas';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '../api';

/** How often an admin's list is read again while it is open: a mission of another commander has no live event for them. */
const REFRESH_MS = 30_000;

export const adminKeys = {
  missions: ['admin', 'missions'] as const,
  stats: ['admin', 'stats'] as const,
  commanders: ['admin', 'commanders'] as const,
};

const queryString = (query: Partial<AdminMissionsQuery>) => {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) if (value !== undefined) params.set(key, String(value));
  const text = params.toString();
  return text ? `?${text}` : '';
};

/** Every mission of every commander (UC-C30), with the filters the list has chosen. */
export function useAdminMissions(query: Partial<AdminMissionsQuery>) {
  return useQuery({
    queryKey: [...adminKeys.missions, query],
    queryFn: ({ signal }) => apiRequest(`/admin/missions${queryString(query)}`, { schema: AdminMissionPage, signal }),
    refetchInterval: REFRESH_MS,
  });
}

/** The commanders a mission can be given to (UC-C02). */
export function useAdminCommanders() {
  return useQuery({
    queryKey: adminKeys.commanders,
    queryFn: ({ signal }) => apiRequest('/admin/commanders', { schema: AdminCommanderList, signal }),
  });
}

/**
 * Creates a mission for a commander (UC-C02), then sends the missing person's photo when there is one. The mission
 * stands even if the photo fails; `photoFailed` tells the caller to say so.
 */
export function useAdminCreateMission() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ body, photo }: { body: CreateMissionBody & { commanderId: string }; photo: File | null }) => {
      const mission = await apiRequest('/admin/missions', { method: 'POST', body, schema: AdminMissionRef });
      if (!photo) return { mission, photoFailed: false };
      try {
        await apiRequest(`/admin/missions/${mission.id}/photo`, { method: 'PUT', body: photo });
        return { mission, photoFailed: false };
      } catch {
        return { mission, photoFailed: true };
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['admin'] }),
  });
}

/** Creates a commander account with the first password the admin typed (UC-C31). */
export function useCreateCommander() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateCommanderBody) =>
      apiRequest('/admin/commanders', { method: 'POST', body, schema: AdminCommander }),
    // Fail at once without a connection: a paused creation would be sent later, its password never shown.
    networkMode: 'always',
    onSuccess: () => queryClient.invalidateQueries({ queryKey: adminKeys.commanders }),
  });
}

/** Gives a commander who forgot their password a new one; the server signs them out everywhere. */
export function useResetCommanderPassword() {
  return useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      apiRequest(`/admin/commanders/${id}/password`, { method: 'PUT', body: { password } }),
    // As above: a password changed later, unseen, would lock the commander out.
    networkMode: 'always',
  });
}

/** The summary numbers of the missions opened in a date range (UC-C30). */
export function useAdminStats(query: Partial<AdminStatsQuery>) {
  return useQuery({
    queryKey: [...adminKeys.stats, query],
    queryFn: ({ signal }) => apiRequest(`/admin/stats${queryString(query)}`, { schema: AdminStats, signal }),
  });
}

/** Hands a mission that has not ended to another commander; the previous one loses access at once (decision 122). */
export function useReplaceCommander(missionId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (commanderId: string) =>
      apiRequest(`/admin/missions/${missionId}/commander`, {
        method: 'PUT',
        body: { commanderId },
        schema: AdminMissionRef,
      }),
    // Fail at once without a connection: a paused replacement would be sent later, after the admin backed out.
    networkMode: 'always',
    // Also after a refusal: the mission may have ended since the list was read. Not awaited, so the answer shows at once.
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
  });
}
