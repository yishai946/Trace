import type { LngLatPolygon } from '@trace/geo';
import { AreaSplitResponse, type AreaSplitArea } from '@trace/schemas';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { apiRequest } from '../../api';
import { mergeAreas, reshapeArea } from './editDraft';

/** A probability map with a zone to work in: without one there is nothing to divide by. */
export function hasZones(response: { map?: { containment: { minProbability: number | null }[] } | null } | undefined) {
  return (response?.map?.containment ?? []).some((line) => line.minProbability !== null);
}

/** The zones of the probability map the commander can search now, from the most likely to the widest. */
export const ZONE_LEVELS = [0.25, 0.5, 0.75, 0.95] as const;
export type ZoneLevel = (typeof ZONE_LEVELS)[number];
/** The zone a split works in unless the commander chooses another. */
export const DEFAULT_ZONE: ZoneLevel = 0.75;
/** How many more areas one press of "suggest more areas" adds to the wave. */
const MORE_STEP = 4;

/**
 * The "smart split" of the search into areas (decision 134): what the commander asked for and the server's proposal for
 * it. There is nothing to choose: the server proposes areas of a size one team can scan, and nothing is saved until the
 * commander approves.
 */
export function useSmartSplit(
  missionId: string,
  existing: readonly LngLatPolygon[] = [],
  level: ZoneLevel = DEFAULT_ZONE,
) {
  const [open, setOpen] = useState(false);
  const [run, setRun] = useState(0);
  /** Areas asked for beyond the wave the searchers call for. */
  const [more, setMore] = useState(0);
  /** Less relevant free areas the proposal is to replace. */
  const [replacing, setReplacing] = useState<string[]>([]);
  const key = open ? `${run}:${level}:${more}` : '';
  /** The list the commander has edited (areas dropped or joined), for the proposal of this run. */
  const [edited, setEdited] = useState<{ key: string; areas: AreaSplitArea[] } | null>(null);
  const query = useQuery({
    queryKey: ['area-split', missionId, key],
    queryFn: ({ signal }) =>
      apiRequest(`/missions/${missionId}/area-split`, {
        method: 'POST',
        body: { level, more, replacing },
        schema: AreaSplitResponse,
        signal,
      }),
    enabled: open,
    // Calculated when asked for, and only then: coming back to the tab or the network does not divide again.
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
    retry: false,
  });
  const response = query.data ?? null;
  const kept: AreaSplitArea[] = useMemo(
    () => (edited?.key === key ? edited.areas : (response?.areas ?? [])),
    [edited, key, response],
  );
  /** The areas marked to be joined, by priority. */
  const [picked, setPicked] = useState<number[]>([]);
  /** The area asked to be in view; the first one while it is gone or none was asked for. */
  const [asked, show] = useState<number | null>(null);
  const shown = kept.some((area) => area.priority === asked) ? asked : (kept[0]?.priority ?? null);
  /** The area whose border is being moved, and the border as it is now. */
  const [editing, setEditing] = useState<{ priority: number; original: LngLatPolygon; draft: LngLatPolygon } | null>(
    null,
  );
  const change = (update: (areas: AreaSplitArea[]) => AreaSplitArea[]) =>
    setEdited((prev) => ({ key, areas: update(prev?.key === key ? prev.areas : (response?.areas ?? [])) }));
  return {
    open,
    loading: query.isFetching,
    failed: query.isError,
    response,
    kept,
    /** Asks for a few more areas on top of the wave. */
    askMore: () => setMore((n) => n + MORE_STEP),
    start: (replaced: string[] = []) => {
      setReplacing(replaced);
      setMore(0);
      setPicked([]);
      show(null);
      setEditing(null);
      setRun((n) => n + 1);
      setOpen(true);
    },
    close: () => {
      setOpen(false);
      setPicked([]);
      setEditing(null);
    },
    remove: (priority: number) => {
      setPicked((now) => now.filter((p) => p !== priority));
      const at = kept.findIndex((area) => area.priority === priority);
      if (priority === shown) show((kept[at + 1] ?? kept[at - 1])?.priority ?? null);
      change((areas) => areas.filter((area) => area.priority !== priority));
    },
    picked,
    /** The area the panel shows and the map marks. */
    shown,
    show,
    /** Marks an area to be joined, or takes the mark off, and brings it into view. */
    pick: (priority: number) => {
      show(priority);
      setPicked((now) => (now.includes(priority) ? now.filter((p) => p !== priority) : [...now, priority]));
    },
    editing,
    /** Starts moving the border of one area. */
    startEdit: (priority: number) => {
      const area = kept.find((a) => a.priority === priority);
      if (area) setEditing({ priority, original: area.polygon, draft: area.polygon });
    },
    changeEdit: (draft: LngLatPolygon) => setEditing((now) => (now ? { ...now, draft } : now)),
    cancelEdit: () => setEditing(null),
    /** Keeps the moved border: the area is cut around the existing areas and the other proposed areas give way. */
    finishEdit: () => {
      if (!editing) return;
      change((areas) => reshapeArea(areas, editing.priority, editing.draft, existing));
      setEditing(null);
    },
    /** Joins the chosen areas into one. False when they do not all touch. */
    merge: (priorities: readonly number[]) => {
      const merged = mergeAreas(kept, priorities);
      if (merged) {
        change(() => merged);
        setPicked([]);
      }
      return merged !== null;
    },
    retry: () => void query.refetch(),
  };
}
