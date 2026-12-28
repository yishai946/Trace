import { AreaSplitResponse, type AreaSplitArea } from '@trace/schemas';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { apiRequest } from '../../api';

/** What the split asks for: the middle containment level and the server's default time for one team to scan an area. */
const REQUEST = { level: 0.75 } as const;

/**
 * The "smart split" of the search into areas (decision 134): what the commander asked for and the server's proposal for
 * it. There is nothing to choose: the server proposes areas of a size one team can scan, and nothing is saved until the
 * commander approves.
 */
export function useSmartSplit(missionId: string) {
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState(0);
  const key = open ? String(run) : '';
  const [removed, setRemoved] = useState<{ key: string; priorities: ReadonlySet<number> }>({
    key: '',
    priorities: new Set(),
  });
  const query = useQuery({
    queryKey: ['area-split', missionId, key],
    queryFn: ({ signal }) =>
      apiRequest(`/missions/${missionId}/area-split`, {
        method: 'POST',
        body: REQUEST,
        schema: AreaSplitResponse,
        signal,
      }),
    enabled: open,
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
    open,
    loading: query.isFetching,
    failed: query.isError,
    response,
    kept,
    start: () => {
      setRun((n) => n + 1);
      setOpen(true);
    },
    close: () => setOpen(false),
    remove: (priority: number) =>
      setRemoved((prev) => ({ key, priorities: new Set([...(prev.key === key ? prev.priorities : []), priority]) })),
    retry: () => void query.refetch(),
  };
}
