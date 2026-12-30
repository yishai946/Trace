import { useEffect, useMemo, useRef, useState } from 'react';
import type { LngLatPolygon, Polygon } from '@trace/geo';
import { PolygonGeometry } from '@trace/schemas';
import type { MapDraftArea } from '@trace/map';
import { usePolygonMutations, useProbability } from '../../../mission/missionQueries';
import { hasZones, useSmartSplit, type ZoneLevel } from '../../../mission/smartSplit';
import { recordWave } from '../../../mission/waveRecord';
import { geometryFocus } from '../../../map/focusTargets';
import type { MapFocus } from '../../../map/MissionMap';

interface SmartSplitFlowOptions {
  /** Closes the other proposal when this one opens. */
  closeOthers: () => void;
  /** Moves the map to a proposal once it arrives. */
  fitMap?: (focus: MapFocus) => void;
  /** The areas the mission already has: a moved border stays out of them. */
  existing?: readonly LngLatPolygon[];
  /** The zone of the probability map the split works in. */
  level?: ZoneLevel;
}

/**
 * "Smart split of the search into areas" (decision 134): the proposal is drawn on the map as numbered drafts, and the
 * commander saves what remains of it as search areas in one request, all or none.
 */
export function useSmartSplitFlow(
  missionId: string,
  { closeOthers, fitMap, existing = [], level }: SmartSplitFlowOptions,
) {
  const split = useSmartSplit(missionId, existing, level);
  const { createMany, removeMany } = usePolygonMutations(missionId);
  const { data } = useProbability(missionId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** The areas this split saved and not yet taken back, so the commander can undo the whole split. */
  const [saved, setSaved] = useState<string[]>([]);
  const { open, kept } = split;
  const proposal = split.response;
  // The map moves to the whole proposal once, when it arrives; editing it afterwards leaves the view where it is.
  const fitted = useRef<unknown>(null);
  useEffect(() => {
    if (!fitMap || proposal?.status !== 'ready' || proposal.areas.length === 0 || fitted.current === proposal) return;
    fitted.current = proposal;
    fitMap(
      geometryFocus({ type: 'MultiPolygon', coordinates: proposal.areas.map((area) => area.polygon.coordinates) }),
    );
  }, [proposal, fitMap]);
  const { picked, editing, shown } = split;
  // The area whose border is being moved is on the map as the editable shape, so it is left out of the drafts.
  const draftAreas: MapDraftArea[] | undefined = useMemo(
    () =>
      open
        ? kept
            .filter((area) => area.priority !== editing?.priority)
            .map((area) => ({
              rings: area.polygon.coordinates,
              priority: area.priority,
              // The area in view is marked too, so the commander sees which one the panel describes.
              selected: picked.includes(area.priority) || (kept.length > 1 && area.priority === shown),
            }))
        : undefined,
    [open, kept, picked, editing, shown],
  );
  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const created = await createMany.mutateAsync(
        split.kept.map((area) => ({ geometry: area.polygon, place: area.place })),
      );
      recordWave(
        missionId,
        created.map((polygon) => polygon.id),
      );
      setSaved((ids) => [...ids, ...created.map((polygon) => polygon.id)]);
      for (const area of split.kept) split.remove(area.priority);
    } catch {
      setError('האזורים לא נשמרו. אפשר לנסות שוב.');
    } finally {
      setSaving(false);
    }
  };
  /** Takes back the saved areas in one request; one that has searchers on it stays, and the rest are said. */
  const undo = async () => {
    setSaving(true);
    setError(null);
    try {
      const { keptIds } = await removeMany.mutateAsync(saved);
      setSaved(keptIds);
      if (keptIds.length === 0) split.close();
      else setError(`${keptIds.length} אזורים לא נמחקו, כי יש בהם מחפשים פעילים.`);
    } catch {
      setError('הביטול נכשל. אפשר לנסות שוב.');
    } finally {
      setSaving(false);
    }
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
    /** What the map needs to move the border of the area being edited. */
    mapEditing: editing ? { polygonId: `draft-${editing.priority}`, geometry: editing.original } : null,
    /** The border as the commander moves it on the map. */
    changeBorder: (moved: Polygon) => {
      const border = PolygonGeometry.safeParse(moved);
      if (border.success) split.changeEdit(border.data);
    },
    hasMap: hasZones(data),
    saving,
    error,
    save,
    start: (replaced: string[] = []) => {
      closeOthers();
      setError(null);
      setSaved([]);
      split.start(replaced);
    },
  };
}
