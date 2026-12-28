import type { LngLatPolygon } from '@trace/geo';
import { AreaSplitResponse, type AreaSplitArea } from '@trace/schemas';
import { useQuery } from '@tanstack/react-query';
import { useMemo, useState } from 'react';
import { apiRequest } from '../../api';
import { mergeAreas, reshapeArea } from './editDraft';

/** What the split asks for: the middle containment level and the server's default time for one team to scan an area. */
const REQUEST = { level: 0.75 } as const;

/**
 * The "smart split" of the search into areas (decision 134): what the commander asked for and the server's proposal for
 * it. There is nothing to choose: the server proposes areas of a size one team can scan, and nothing is saved until the
 * commander approves.
 */
export function useSmartSplit(missionId: string, existing: readonly LngLatPolygon[] = []) {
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
  /** The areas marked to be joined, by priority. */
  const [picked, setPicked] = useState<number[]>([]);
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
    start: () => {
      setPicked([]);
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
      change((areas) => areas.filter((area) => area.priority !== priority));
    },
    picked,
    /** Marks an area to be joined, or takes the mark off. */
    pick: (priority: number) =>
      setPicked((now) => (now.includes(priority) ? now.filter((p) => p !== priority) : [...now, priority])),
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
