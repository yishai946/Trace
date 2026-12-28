import type { MapScanRoute } from '@trace/map';
import type { MissionPolygon, Participant, PolygonScanRoutes, ScanRoute, ScanRoutesProposal } from '@trace/schemas';
import { isActiveInPolygon } from '@trace/domain';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ApiRequestError } from '../../api';
import { useScanRouteMutations, useScanRoutes } from '../../mission/missionQueries';
import { scanRoutesError } from '../../mission/ScanRoutesPanel/scanRoutesError';

interface PolygonSelection {
  /** The polygon whose Inspector is open, or null. */
  selected: MissionPolygon | null;
  /** The boundary being edited: the routes are hidden until it is saved. */
  edit: unknown;
}

/** A proposal with what it was cut for: a new boundary or another set of searchers voids it. */
interface Draft {
  proposal: ScanRoutesProposal;
  basis: string;
}

const toMapRoutes = (routes: ScanRoute[], participants: Participant[], draft: boolean): MapScanRoute[] =>
  routes.flatMap((route) => {
    const searcher = participants.find((p) => p.id === route.participantId);
    return searcher
      ? [{ participantId: route.participantId, callsign: searcher.callsign, lines: route.route.coordinates, draft }]
      : [];
  });

/** The polygon and its searchers, as a key: a proposal holds only while it is the same. */
function basisOf(polygon: MissionPolygon | null, participants: Participant[]): string {
  if (!polygon) return '';
  const ids = participants.filter((p) => isActiveInPolygon(p, polygon.id)).map((p) => p.id);
  return JSON.stringify([polygon.id, polygon.geometry.coordinates, ids.sort()]);
}

const assignedCount = (polygon: MissionPolygon | null, participants: Participant[]) =>
  polygon ? participants.filter((p) => isActiveInPolygon(p, polygon.id)).length : 0;

interface AutoProposal {
  saved: PolygonScanRoutes | undefined;
  draft: ScanRoutesProposal | null;
  editing: boolean;
  basis: string;
  hasSearchers: boolean;
  propose: ReturnType<typeof useScanRouteMutations>['propose'];
}

/**
 * A join, a leave or a new boundary made the approved routes stale: a fresh proposal, over the ground not yet
 * searched, is made once per basis. The commander still approves it; a failure stays silent here (#1049).
 */
function useAutoProposal(input: AutoProposal, onProposal: (proposal: ScanRoutesProposal) => void) {
  const { saved, draft, editing, basis, hasSearchers, propose } = input;
  const tried = useRef('');
  const stale = !!saved?.approvedAt && saved.stale;
  const ready = stale && !draft && !editing && hasSearchers && basis !== '' && !propose.isPending;
  const { mutate } = propose;
  useEffect(() => {
    if (!ready || tried.current === basis) return;
    tried.current = basis;
    mutate({}, { onSuccess: onProposal });
  }, [ready, basis, mutate, onProposal]);
}

/** Gives route `index` the searcher of route `other`, and the other way round. */
export function swapSearchers(proposal: ScanRoutesProposal, index: number, other: number): ScanRoutesProposal {
  const routes = proposal.routes.map((route, i) => {
    const from = i === index ? other : i === other ? index : i;
    return { ...route, participantId: proposal.routes[from]?.participantId ?? route.participantId };
  });
  return { ...proposal, routes };
}

/**
 * The scan routes of the selected polygon (#605): the approved ones, and a proposal the commander reviews, swaps and
 * approves. Nothing is saved or sent until the approval. The map draws the proposal dashed, else the approved routes.
 */
export function useScanRoutePlan(
  missionId: string,
  selection: PolygonSelection,
  participants: Participant[],
  active = true,
) {
  const polygon = selection.selected;
  const editing = !!selection.edit;
  const polygonId = polygon?.id ?? null;
  const savedQuery = useScanRoutes(missionId, polygonId);
  const { propose, save } = useScanRouteMutations(missionId, polygonId);
  const [state, setState] = useState<Draft | null>(null);
  const [failure, setFailure] = useState<{ basis: string; message: string } | null>(null);
  const basis = basisOf(polygon, participants);
  // A proposal and an error belong to the polygon and searchers they were made for.
  const draft = state?.basis === basis ? state.proposal : null;
  const error = failure?.basis === basis ? failure.message : null;
  const saved = savedQuery.data;

  const mapRoutes = useMemo(() => {
    if (editing) return [];
    if (draft) return toMapRoutes(draft.routes, participants, true);
    return saved ? toMapRoutes(saved.routes, participants, false) : [];
  }, [editing, draft, saved, participants]);

  useAutoProposal(
    { saved, draft, editing, basis, hasSearchers: active && assignedCount(polygon, participants) > 0, propose },
    (proposal) => setState({ proposal, basis }),
  );

  const fail = (cause: unknown) => {
    // The assignment or the boundary changed on the server: the proposal no longer fits.
    if (cause instanceof ApiRequestError && cause.code === 'VALIDATION_ERROR') setState(null);
    setFailure({ basis, message: scanRoutesError(cause) });
  };
  return {
    saved,
    loading: savedQuery.isPending && !!polygonId,
    loadFailed: savedQuery.isError && !saved,
    draft,
    mapRoutes,
    busy: propose.isPending || save.isPending,
    error,
    propose: (spacingMeters?: number) => {
      setFailure(null);
      propose.mutate({ spacingMeters }, { onSuccess: (proposal) => setState({ proposal, basis }), onError: fail });
    },
    swap: (index: number, other: number) =>
      setState((s) => (s ? { ...s, proposal: swapSearchers(s.proposal, index, other) } : s)),
    approve: () => {
      if (!draft) return;
      setFailure(null);
      save.mutate(
        { spacingMeters: draft.spacingMeters, routes: draft.routes },
        { onSuccess: () => setState(null), onError: fail },
      );
    },
    cancel: () => {
      setFailure(null);
      setState(null);
    },
  };
}
