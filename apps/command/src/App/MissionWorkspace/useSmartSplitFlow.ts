import { useMemo, useState } from 'react';
import type { MapDraftArea } from '@trace/map';
import { usePolygonMutations, useProbability } from '../../mission/missionQueries';
import { useSmartSplit } from '../../mission/smartSplit';

/**
 * "Smart split of the search into areas" (decision 134): the proposal is drawn on the map as numbered drafts, and the
 * commander saves what remains of it as search areas, one by one, each saved area leaving the list so a retry after a
 * failure saves only the rest.
 */
export function useSmartSplitFlow(missionId: string, closeOthers: () => void) {
  const split = useSmartSplit(missionId);
  const { createInBatch, refresh } = usePolygonMutations(missionId);
  const { data } = useProbability(missionId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
        await createInBatch.mutateAsync({ geometry: area.polygon });
        split.remove(area.priority);
      }
      split.close();
    } catch {
      setError('לא כל האזורים נשמרו. אפשר לנסות שוב לשמור את השאר.');
    } finally {
      // Once for all of them: a read after each save makes the server redo work for every polygon saved so far.
      await refresh();
      setSaving(false);
    }
  };
  return {
    ...split,
    draftAreas,
    hasMap: (data?.map?.containment ?? []).some((line) => line.minProbability !== null),
    saving,
    error,
    save,
    start: () => {
      closeOthers();
      setError(null);
      split.start();
    },
  };
}
