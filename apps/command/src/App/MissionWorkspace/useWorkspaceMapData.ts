import { boundsOf, type LngLat, type LngLatBox } from '@trace/geo';
import type { MapScanRoute } from '@trace/map';
import type { LkpPoint, Mission, MissionPolygon, Participant, Report, Sighting, Sos } from '@trace/schemas';
import { useMemo, useState } from 'react';
import { useCoverageCells } from '../../mission/missionQueries';
import { toMapData } from '../../mission/toMapData';
import { shownPoint } from './shownPoint';
import { focusRings, useStableCoverage, useStableGrid } from '../../mission/hexOverlay';

interface WorkspaceMapInput {
  mission: Mission;
  polygons: MissionPolygon[];
  participants: Participant[];
  sightings: Sighting[] | undefined;
  lkps: LkpPoint[] | undefined;
  reports: Report[];
  sos: Sos[];
  selectedPolygonId: string | null;
  editingPolygonId: string | null;
  /** The searcher whose panel is open: their covered cells are outlined (decision 103). */
  focusSearcherId: string | null;
  /** A spot chosen on the map and not saved yet: a new sighting, or where the missing person was found. */
  draft: { position: LngLat; kind: 'sighting' | 'located' } | null;
  /** The point chosen in the sightings panel, marked on the map. */
  shownPointId?: string | null;
  /** The selected polygon's scan routes: a proposal under review, else the approved ones. */
  scanRoutes?: MapScanRoute[];
}

/** The unsaved spot to draw: a new sighting's, else the place where the missing person was found. */
export function draftSpot(sightingAt: LngLat | null, locatedAt: LngLat | null): WorkspaceMapInput['draft'] {
  if (sightingAt) return { position: sightingAt, kind: 'sighting' };
  return locatedAt ? { position: locatedAt, kind: 'located' } : null;
}

/** What the mission's map draws, and where it opens. */
export function useWorkspaceMapData({
  mission,
  polygons,
  participants,
  sightings,
  lkps,
  reports,
  sos,
  selectedPolygonId,
  editingPolygonId,
  focusSearcherId,
  draft,
  shownPointId = null,
  scanRoutes,
}: WorkspaceMapInput) {
  // The map opens on everything the mission has placed: polygons, rally point and LKP. Read once, at mount.
  const [initialView] = useState(() => {
    const points = [mission.rallyPoint, ...(mission.lkp ? [mission.lkp.position] : [])];
    const bounds = boundsOf({
      type: 'GeometryCollection',
      geometries: [...points, ...polygons.map((p) => p.geometry)],
    });
    return { center: mission.rallyPoint.coordinates, zoom: 14, bounds };
  });

  // The covered cells are counted by the server and only drawn here (decision 103).
  const { data: covered, isError: coverageError, refetch: retryCoverage } = useCoverageCells(mission.id);
  // What the map shows: the grid is drawn only there.
  const [visible, setVisible] = useState<{ box: LngLatBox; zoom: number; tilted: boolean } | null>(null);
  const grid = useStableGrid(polygons, covered, visible);
  const coverage = useStableCoverage(polygons, covered);
  const focus = useMemo(() => focusRings(covered ?? [], focusSearcherId), [covered, focusSearcherId]);
  const overlay = useMemo(() => ({ coverage, grid }), [coverage, grid]);

  const saved = useMemo(
    () =>
      toMapData({
        mission,
        polygons,
        participants,
        sightings: sightings ?? [],
        lkps: lkps ?? [],
        reports,
        sos,
        selectedPolygonId,
        editingPolygonId,
        ...overlay,
      }),
    [mission, polygons, participants, sightings, lkps, reports, sos, selectedPolygonId, editingPolygonId, overlay],
  );
  const highlight = useMemo(
    () => shownPoint(shownPointId, sightings, mission.lkp),
    [shownPointId, sightings, mission.lkp],
  );
  const data = useMemo(
    () => ({
      ...saved,
      focus,
      scanRoutes,
      highlight,
      sightings: draft
        ? [
            ...saved.sightings,
            { id: 'draft', position: draft.position, label: draft.kind === 'located' ? 'מקום האיתור' : 'תצפית חדשה' },
          ]
        : saved.sightings,
    }),
    [saved, draft, highlight, focus, scanRoutes],
  );

  // A failed load shows a notice with a retry; a cached earlier answer still draws, so only an empty map is reported.
  const coverageFailed = coverageError && !covered ? { onRetry: () => void retryCoverage() } : null;

  return { initialView, data, onVisibleAreaChange: setVisible, coverageFailed };
}
