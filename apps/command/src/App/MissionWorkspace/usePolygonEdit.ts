import { isActiveInPolygon } from '@trace/domain';
import { findOutside, type Polygon } from '@trace/geo';
import { PolygonGeometry, SearchersOutsideDetails, type MissionPolygon, type Participant } from '@trace/schemas';
import { useMemo, useState } from 'react';
import { ApiRequestError } from '../../api';
import type { OutsideSearcher } from '../../mission/BoundaryEditBar';
import { errorMessage, statusErrorMessage } from '../../mission/errorMessage';
import { usePolygonMutations } from '../../mission/missionQueries';
import { keepHoles } from './keepHoles';

interface BoundaryEdit {
  polygonId: string;
  original: PolygonGeometry;
  draft: PolygonGeometry;
  /** Searchers the server reported outside, when its data was newer than the map's. */
  serverOutside: OutsideSearcher[] | null;
}

/** The selected polygon lives in the console's navigation, so the search areas page can select one. */
export interface PolygonSelection {
  selectedId: string | null;
  onSelect: (polygonId: string | null) => void;
}

interface PolygonEditInput extends PolygonSelection {
  missionId: string;
  polygons: MissionPolygon[];
  participants: Participant[];
}

/** The polygon the commander selected on the map, and drawing, renaming, deleting and moving its boundary. */
export function usePolygonEdit({ missionId, polygons, participants, selectedId, onSelect }: PolygonEditInput) {
  const mutations = usePolygonMutations(missionId);
  const [edit, setEdit] = useState<BoundaryEdit | null>(null);
  const [error, setError] = useState<string | null>(null);
  const selected = polygons.find((p) => p.id === selectedId) ?? null;
  const fail = (e: Error) => setError(errorMessage(e));

  // The client warns as the boundary moves; the server checks again when saving.
  const outside = useMemo<OutsideSearcher[]>(() => {
    if (!edit) return [];
    if (edit.serverOutside) return edit.serverOutside;
    const located = participants.flatMap((p) =>
      isActiveInPolygon(p, edit.polygonId) && p.position ? [{ p, position: p.position }] : [],
    );
    return findOutside(
      located.map(({ p, position }) => ({ id: p.id, position })),
      edit.draft,
    ).flatMap(({ id, meters }) => {
      const found = located.find((l) => l.p.id === id);
      return found ? [{ callsign: found.p.callsign, name: found.p.name, meters }] : [];
    });
  }, [edit, participants]);

  const select = (polygonId: string | null) => {
    onSelect(polygonId);
    setError(null);
  };

  const saveBoundary = () => {
    if (!edit) return;
    mutations.update.mutate(
      { polygonId: edit.polygonId, geometry: edit.draft, confirmSearchersOutside: outside.length > 0 },
      {
        onSuccess: () => {
          setEdit(null);
          setError(null);
        },
        onError: (e) => {
          // The server knows of searchers outside that the map did not show yet: ask the commander to confirm them.
          const details =
            e instanceof ApiRequestError && e.code === 'SEARCHERS_OUTSIDE_POLYGON'
              ? SearchersOutsideDetails.safeParse(e.details)
              : null;
          if (details?.success) setEdit({ ...edit, serverOutside: details.data.searchers });
          else fail(e);
        },
      },
    );
  };

  return {
    /** All the mission's polygons, as given. */
    polygons,
    selected,
    selectedId,
    edit,
    /** What the map needs to edit the boundary: the polygon and the geometry the edit started from. */
    editing: edit ? { polygonId: edit.polygonId, geometry: edit.original } : null,
    error,
    outside,
    busy:
      mutations.create.isPending ||
      mutations.update.isPending ||
      mutations.remove.isPending ||
      mutations.setStatus.isPending,
    select,
    create: (drawn: Polygon, onSaved?: () => void) => {
      const geometry = PolygonGeometry.safeParse(drawn);
      if (!geometry.success) {
        setError('הפוליגון שצויר אינו תקין. ציירו אותו שוב.');
        return;
      }
      setError(null);
      // Its own promise, not `mutate`'s callbacks: those run for the latest drawn area only, so an earlier one that
      // failed would vanish from the map in silence.
      mutations.create.mutateAsync({ geometry: geometry.data }).then((created) => {
        onSelect(created.id);
        onSaved?.();
      }, fail);
    },
    rename: (name: string) => {
      if (!selected) return;
      mutations.update.mutate({ polygonId: selected.id, name }, { onSuccess: () => setError(null), onError: fail });
    },
    setStatus: (status: 'active' | 'completed', confirmActiveSearchers: boolean, restartSearchers = false) => {
      if (!selected) return;
      mutations.setStatus.mutate(
        { polygonId: selected.id, status, confirmActiveSearchers, restartSearchers },
        { onSuccess: () => setError(null), onError: (e) => setError(statusErrorMessage(e)) },
      );
    },
    remove: () => {
      if (!selected) return;
      mutations.remove.mutate(selected.id, { onSuccess: () => select(null), onError: fail });
    },
    startBoundaryEdit: () => {
      if (!selected) return;
      setError(null);
      setEdit({ polygonId: selected.id, original: selected.geometry, draft: selected.geometry, serverOutside: null });
    },
    changeBoundary: (changed: Polygon) => {
      const draft = PolygonGeometry.safeParse(edit ? keepHoles(changed, edit.original) : changed);
      if (draft.success) setEdit((e) => (e ? { ...e, draft: draft.data, serverOutside: null } : e));
    },
    cancelBoundaryEdit: () => {
      setEdit(null);
      setError(null);
    },
    saveBoundary,
  };
}
