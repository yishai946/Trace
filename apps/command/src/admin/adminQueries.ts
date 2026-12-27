import { AdminMissionPage, type AdminMissionsQuery } from '@trace/schemas';
import { useQuery } from '@tanstack/react-query';
import { apiRequest } from '../api';

/** How often an admin's list is read again while it is open: a mission of another commander has no live event for them. */
const REFRESH_MS = 30_000;

export const adminKeys = { missions: ['admin', 'missions'] as const };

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
