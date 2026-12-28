import { useMemo, useState } from 'react';
import type { MapDraftArea } from '@trace/map';
import { usePolygonMutations, useProbability } from '../../../mission/missionQueries';
import { useSmartSplit } from '../../../mission/smartSplit';

/**
 * "Smart split of the search into areas" (decision 134): the proposal is drawn on the map as numbered drafts, and the
 * commander saves what remains of it as search areas, one by one, each saved area leaving the list so a retry after a
 * failure saves only the rest.
 */
export function useSmartSplitFlow(missionId: string, closeOthers: () => void) {
  const split = useSmartSplit(missionId);
  const { createInBatch, remove, refresh } = usePolygonMutations(missionId);
  const { data } = useProbability(missionId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The areas this split saved and not yet taken back, so the commander can undo the whole split. */
  const [saved, setSaved] = useState<string[]>([]);
  const { open, kept } = split;
  const draftAreas: MapDraftArea[] | undefined = useMemo(
    () => (open ? kept.map((area) => ({ rings: area.polygon.coordinates, priority: area.priority })) : undefined),
    [open, kept],
  );
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      for (const area of split.kept) {
        const polygon = await createInBatch.mutateAsync({ geometry: area.polygon });
        setSaved((ids) => [...ids, polygon.id]);
        split.remove(area.priority);
      }
    } catch {
      setError('לא כל האזורים נשמרו. אפשר לנסות שוב לשמור את השאר.');
    } finally {
      // The list is read once for all of them, not after each save.
      await refresh();
      setSaving(false);
    }
  };
  /** Takes back the saved areas one by one; one that has searchers on it stays, and the rest are said. */
  const undo = async () => {
    setSaving(true);
    setError(null);
    const left: string[] = [];
    for (const id of saved) {
      try {
        await remove.mutateAsync(id);
      } catch {
        left.push(id);
      }
    }
    setSaved(left);
    setSaving(false);
    if (left.length === 0) split.close();
    else setError(`${left.length} אזורים לא נמחקו, כי יש בהם מחפשים פעילים או שהמחיקה נכשלה.`);
  };
  return {
    ...split,
    saved: saved.length,
    undo,
    close: () => {
      setSaved([]);
      split.close();
    },
    draftAreas,
    hasMap: (data?.map?.containment ?? []).some((line) => line.minProbability !== null),
    saving,
    error,
    save,
    start: () => {
      closeOthers();
      setError(null);
      setSaved([]);
      split.start();
    },
  };
}
