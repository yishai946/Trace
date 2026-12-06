import { boundsOf, type LngLat, type LngLatBox } from '@trace/geo';
import type { LkpPoint, Mission, MissionPolygon, Participant, Report, Sighting, Sos } from '@trace/schemas';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { missionKeys, useAssignments, useCoverageCells, useParticipantTracks } from '../../mission/missionQueries';
import { toMapData } from '../../mission/toMapData';
import { useStableCoverage, useStableGrid } from '../../mission/hexOverlay';
import { trackOverlay } from '../../mission/trackOverlay';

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
  /** A spot chosen on the map and not saved yet: a new sighting, or where the missing person was found. */
  draft: { position: LngLat; kind: 'sighting' | 'located' } | null;
  /** The route of the searcher whose panel is open. */
  route: { participantId: string; positions: LngLat[] } | null;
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
  draft,
  route,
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

  // Every assigned searcher's route, live: `participant.tracked` extends the routes. The ground searched so far is
  // counted by the server and only drawn here.
  const assigned = useMemo(() => participants.filter((p) => p.polygonId !== null).map((p) => p.id), [participants]);
  const points = useParticipantTracks(mission.id, assigned);
  // The assignment history says which polygon each point belongs to; it is read again whenever someone is moved.
  const queryClient = useQueryClient();
  const assignmentKey = participants.map((p) => `${p.id}:${p.polygonId ?? ''}`).join(',');
  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: missionKeys.assignments(mission.id) });
  }, [queryClient, mission.id, assignmentKey]);
  const { data: assignments } = useAssignments(mission.id, true);
  const { data: covered } = useCoverageCells(mission.id);
  // What the map shows: the grid is drawn only there.
  const [visible, setVisible] = useState<{ box: LngLatBox; zoom: number; tilted: boolean } | null>(null);
  const grid = useStableGrid(polygons, covered, visible);
  const coverage = useStableCoverage(polygons, covered);
  const overlay = useMemo(
    () => ({ ...trackOverlay({ polygons, assignments: assignments ?? [], points }), coverage, grid }),
    [polygons, assignments, points, coverage, grid],
  );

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
        route,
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
      route,
      overlay,
    ],
  );
  const data = useMemo(
    () =>
      draft
        ? {
            ...saved,
            sightings: [
              ...saved.sightings,
              { id: 'draft', position: draft.position, label: draft.kind === 'located' ? 'מקום האיתור' : 'תצפית חדשה' },
            ],
          }
        : saved,
    [saved, draft],
  );

  return { initialView, data, onVisibleAreaChange: setVisible };
}
