import type { LngLat } from '@trace/geo';
import type { CreateSightingBody, LkpDecision } from '@trace/schemas';
import { useEffect, useState } from 'react';
import { sightingErrorMessage } from '../../mission/errorMessage';
import { useSightingMutations } from '../../mission/missionQueries';

const NOT_NEWER = 'התצפית נשמרה, אך אינה מאוחרת מהנקודה האחרונה שנראה הנוכחית, ולכן לא הפכה לנקודה האחרונה.';

/** The LKP and sightings panel (UC-C04): open or not, the sighting chosen in it, and adding a sighting from the map. */
export function useSightingPanel(missionId: string) {
  const mutations = useSightingMutations(missionId);
  const [open, setOpen] = useState(false);
  /** The add-sighting form is open; its position comes from a click on the map. */
  const [adding, setAdding] = useState<{ position: LngLat | null } | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  /** The point stays ringed with the panel closed: the phone's panel would cover it. */
  const [pinned, setPinned] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fail = (e: Error) => setError(sightingErrorMessage(e));

  // Escape leaves add-sighting mode, unless a field or the map already used it.
  useEffect(() => {
    if (!adding) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) setAdding(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [adding]);

  const show = (sightingId: string | null) => {
    setError(null);
    setOpen(true);
    setPinned(false);
    setSelectedId(sightingId);
  };

  return {
    open,
    adding,
    /** The spot chosen for the new sighting, once the commander clicked the map. */
    draftPosition: adding?.position ?? null,
    selectedId,
    /** The point ringed on the map: the one chosen in the open panel, or a pinned one. */
    shownId: open || pinned ? selectedId : null,
    error,
    busy: mutations.isPending,
    /** Opens the panel on a sighting, or on the list with `null`. */
    show,
    /** Something else takes the panel's place: it hides and adding ends, but the chosen sighting is kept. */
    hide: () => {
      setOpen(false);
      setPinned(false);
      setAdding(null);
    },
    close: () => {
      setOpen(false);
      setPinned(false);
      setAdding(null);
      setSelectedId(null);
    },
    /** Rings a point with the panel out of the way. */
    pin: (id: string) => {
      setOpen(false);
      setAdding(null);
      setPinned(true);
      setSelectedId(id);
    },
    /** Opens the add form. */
    startAdd: () => {
      show(null);
      setAdding({ position: null });
    },
    cancelAdd: () => setAdding(null),
    place: (position: LngLat) => setAdding({ position }),
    clearError: () => setError(null),
    /** With `asLkp` the sighting becomes the last-seen point once saved, if it is newer. */
    submit: (body: CreateSightingBody, asLkp: boolean) => {
      let accept: string | null = null;
      mutations.create(body, {
        onSuccess: (created) => {
          setAdding(null);
          setSelectedId(created.id);
          setError(asLkp && !created.lkpCandidate ? NOT_NEWER : null);
          if (asLkp && created.lkpCandidate) accept = created.id;
        },
        onError: fail,
        // Only once the create has settled may the next request start (see `once`), so the decision waits for here.
        onSettled: () => {
          if (accept) mutations.decide({ sightingId: accept, decision: 'accepted' }, { onError: fail });
        },
      });
    },
    includeInHeatmap: (sightingId: string, included: boolean) =>
      mutations.includeInHeatmap({ sightingId, included }, { onSuccess: () => setError(null), onError: fail }),
    decide: (sightingId: string, decision: LkpDecision) =>
      mutations.decide({ sightingId, decision }, { onSuccess: () => setError(null), onError: fail }),
  };
}
