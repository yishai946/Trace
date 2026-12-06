import { HEX_AREA_SQUARE_METERS } from '@trace/geo';
import type { MissionPolygon, Participant, PolygonCoverageCells } from '@trace/schemas';
import { useMemo } from 'react';
import { useCoverageCells } from '../../mission/missionQueries';

interface SearcherPanelInput {
  missionId: string;
  searcherId: string | null;
  participants: Participant[];
  polygons: MissionPolygon[];
  /** An ended mission keeps every searcher's covered area readable (UC-C20). */
  missionEnded?: boolean;
}

/** How many hex cells a searcher covered, each counted once per polygon (decision 103). */
export function cellsCoveredBy(coverage: readonly PolygonCoverageCells[], participantId: string): number {
  return coverage.reduce(
    (sum, polygon) => sum + polygon.cells.filter((cell) => cell.participantIds.includes(participantId)).length,
    0,
  );
}

/**
 * The searcher panel's data (UC-C10): the searcher from the live pool, their polygon, and the area they covered, from
 * the mission's covered cells (no route is kept since decision 103). A searcher who ended is no longer shown, unless
 * the mission ended too.
 */
export function useSearcherPanel({ missionId, searcherId, participants, polygons, missionEnded }: SearcherPanelInput) {
  const searcher = participants.find((p) => p.id === searcherId && (missionEnded || p.status !== 'ended')) ?? null;
  const coverage = useCoverageCells(missionId);
  const id = searcher?.id ?? null;
  const cells = useMemo(() => (id && coverage.data ? cellsCoveredBy(coverage.data, id) : null), [id, coverage.data]);
  return {
    searcher,
    /** The mission ended: the position and battery are the last known, not current. */
    historical: !!missionEnded,
    polygonName: polygons.find((p) => p.id === searcher?.polygonId)?.name ?? null,
    coveredSquareMeters: cells === null ? null : cells * HEX_AREA_SQUARE_METERS,
    coverageFailed: coverage.isError,
    retryCoverage: () => void coverage.refetch(),
  };
}
