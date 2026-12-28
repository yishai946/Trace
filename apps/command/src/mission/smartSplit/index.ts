import { AreaSplitResponse, type AreaSplitArea } from '@trace/schemas';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { apiRequest } from '../../api';

export const SPLIT_LEVELS = [0.5, 0.75, 0.95] as const;
export const SPLIT_HOURS = [1, 2, 3, 4, 6] as const;
export const SPLIT_TEAMS = [2, 3, 4, 5, 6] as const;
const DEFAULT_LEVEL = 0.75;
const DEFAULT_HOURS = 3;

interface Params {
  level: number;
  hours: number;
  teams: number | null;
}

/**
 * The "smart split" of the search into areas (decision 134): what the commander asked for and the server's proposal for
 * it. The proposal is asked again whenever a choice changes, and nothing is saved until the commander approves.
 */
export function useSmartSplit(missionId: string) {
  const [params, setParams] = useState<Params | null>(null);
  const key = params ? `${params.level}/${params.hours}/${params.teams}` : '';
  const [removed, setRemoved] = useState<{ key: string; priorities: ReadonlySet<number> }>({
    key: '',
    priorities: new Set(),
  });
  const query = useQuery({
    queryKey: ['area-split', missionId, key],
    queryFn: ({ signal }) =>
      apiRequest(`/missions/${missionId}/area-split`, {
        method: 'POST',
        body: {
          level: params?.level,
          maxMinutes: (params?.hours ?? DEFAULT_HOURS) * 60,
          teams: params?.teams ?? undefined,
        },
        schema: AreaSplitResponse,
        signal,
      }),
    enabled: params !== null,
    staleTime: 0,
    gcTime: 0,
    retry: false,
  });
  const response = query.data ?? null;
  const removedNow = removed.key === key ? removed.priorities : null;
  const kept: AreaSplitArea[] = useMemo(
    () => (response?.areas ?? []).filter((area) => !removedNow?.has(area.priority)),
    [response, removedNow],
  );
  return {
    open: params !== null,
    params,
    loading: query.isFetching,
    failed: query.isError,
    response,
    kept,
    start: () => setParams({ level: DEFAULT_LEVEL, hours: DEFAULT_HOURS, teams: null }),
    close: () => setParams(null),
    change: (next: Partial<Params>) => setParams((p) => (p ? { ...p, ...next } : p)),
    remove: (priority: number) =>
      setRemoved((prev) => ({ key, priorities: new Set([...(prev.key === key ? prev.priorities : []), priority]) })),
    retry: () => void query.refetch(),
  };
}
