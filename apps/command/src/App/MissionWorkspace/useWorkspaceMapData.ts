import { boundsOf, type LngLat, type LngLatBox } from '@trace/geo';
import type { MapDraftArea, MapScanRoute } from '@trace/map';
import type { LkpPoint, Mission, MissionPolygon, Participant, Report, Sighting, Sos } from '@trace/schemas';
import { useMemo, useState } from 'react';
import { useOnline } from '../../hooks/useOnline';
import { probabilityInfoOf, useStuckUpdate } from '../../map/probability';
import { useCoverageCells, useProbability, useProbabilityBasis } from '../../mission/missionQueries';
import { usePolygonPriorities } from '../../mission/polygonPriority';
import { probabilityOverlay } from '../../mission/probabilityOverlay';
import { useStaleAreas } from '../../mission/staleAreas';
import { toMapData } from '../../mission/toMapData';
import { shownPoint } from './shownPoint';
import { useCalculationInfo } from './useCalculationInfo';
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
  /** The recommended area waiting to be saved (UC-C25). */
  draftArea?: LngLat[][] | null;
  /** The areas of a proposed split, numbered by priority. */
  draftAreas?: MapDraftArea[];
  /** A split of the search into areas is being calculated. */
  splitCalculating?: boolean;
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
  draftArea = null,
  draftAreas,
  splitCalculating = false,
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

  // The probability map (UC-C23): read again when a new version is announced, drawn from its cells by reference.
  const { data: probabilityResponse, isFetchedAfterMount } = useProbability(mission.id);
  const { data: basis } = useProbabilityBasis(mission.id, probabilityResponse?.map?.version);
  const online = useOnline();
  const probabilityMap = probabilityResponse?.map;
  const probability = useMemo(() => (probabilityMap ? probabilityOverlay(probabilityMap) : null), [probabilityMap]);
  const reported = useMemo(
    () => ({
      ...probabilityInfoOf(probabilityResponse, basis, online),
      // Only of a loaded map: until then there is no knowing which messages still hold.
      missionId: probabilityResponse ? mission.id : undefined,
      // An answer kept from before says nothing about now: coming back, the map is drawn quietly until asked again.
      ...(isFetchedAfterMount ? {} : { updating: false, version: null }),
    }),
    [probabilityResponse, basis, online, mission.id, isFetchedAfterMount],
  );
  const stuckChecked = useStuckUpdate(reported);
  const probabilityInfo = useCalculationInfo(stuckChecked, mission, online, splitCalculating);

  const priorities = usePolygonPriorities(mission.id, polygons);
  const stale = useStaleAreas(mission.id, mission.status === 'active' ? polygons : undefined);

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
        priorities,
        stale,
        ...overlay,
      }),
    [
      mission,
      polygons,
      participants,
      sightings,
      lkps,
      reports,
      sos,
      selectedPolygonId,
      editingPolygonId,
      priorities,
      stale,
      overlay,
    ],
  );
  const highlight = useMemo(
    () => shownPoint(shownPointId, sightings, mission.lkp, lkps),
    [shownPointId, sightings, mission.lkp, lkps],
  );
  // The place where the missing person was found stays on the map of the ended mission, over its last probability map.
  const foundAt = mission.located?.position.coordinates;
  const spot = draft ?? (foundAt ? draftSpot(null, [foundAt[0] ?? 0, foundAt[1] ?? 0]) : null);
  const data = useMemo(
    () => ({
      ...saved,
      focus,
      scanRoutes,
      highlight,
      probability,
      draftArea,
      draftAreas,
      sightings: spot
        ? [
            ...saved.sightings,
            { id: 'draft', position: spot.position, label: spot.kind === 'located' ? 'מקום האיתור' : 'תצפית חדשה' },
          ]
        : saved.sightings,
    }),
    [saved, spot, highlight, focus, scanRoutes, probability, draftArea, draftAreas],
  );

  // A failed load shows a notice with a retry; a cached earlier answer still draws, so only an empty map is reported.
  const coverageFailed = coverageError && !covered ? { onRetry: () => void retryCoverage() } : null;

  return { initialView, data, onVisibleAreaChange: setVisible, coverageFailed, probabilityInfo };
}
