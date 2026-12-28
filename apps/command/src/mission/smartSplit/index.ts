import { mergePolygons } from '@trace/geo';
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
  /** The list the commander has edited (areas dropped or joined), for the proposal of this run. */
  const [edited, setEdited] = useState<{ key: string; areas: AreaSplitArea[] } | null>(null);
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
  const kept: AreaSplitArea[] = useMemo(
    () => (edited?.key === key ? edited.areas : (response?.areas ?? [])),
    [edited, key, response],
  );
  const change = (update: (areas: AreaSplitArea[]) => AreaSplitArea[]) =>
    setEdited((prev) => ({ key, areas: update(prev?.key === key ? prev.areas : (response?.areas ?? [])) }));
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
    remove: (priority: number) => change((areas) => areas.filter((area) => area.priority !== priority)),
    /** Joins two neighbouring areas into one. False when they do not touch. */
    merge: (first: number, second: number) => {
      const one = kept.find((area) => area.priority === first);
      const two = kept.find((area) => area.priority === second);
      const polygon = one && two ? mergePolygons(one.polygon, two.polygon) : null;
      if (!one || !two || !polygon) return false;
      const joined = joinedArea(one, two, polygon);
      change((areas) =>
        areas
          .filter((area) => area !== one && area !== two)
          .concat(joined)
          .sort((a, b) => a.priority - b.priority),
      );
      return true;
    },
    retry: () => void query.refetch(),
  };
}

/** The area two neighbours make: what they hold adds up, and it keeps the place of the one worth searching first. */
function joinedArea(one: AreaSplitArea, two: AreaSplitArea, polygon: AreaSplitArea['polygon']): AreaSplitArea {
  const first = one.priority <= two.priority ? one : two;
  const squareKm = one.squareKm + two.squareKm;
  const shareOf = (a: number, b: number) => (squareKm > 0 ? (a * one.squareKm + b * two.squareKm) / squareKm : 0);
  return {
    priority: first.priority,
    polygon,
    squareKm: Math.round(squareKm * 1000) / 1000,
    poa: Math.min(1, one.poa + two.poa),
    minutes: one.minutes + two.minutes,
    bearingDegrees: first.bearingDegrees,
    distanceMeters: first.distanceMeters,
    steepShare: Math.round(shareOf(one.steepShare, two.steepShare) * 100) / 100,
    unmappedShare: Math.ceil(shareOf(one.unmappedShare, two.unmappedShare) * 100) / 100,
    oversized: one.oversized || two.oversized,
  };
}
