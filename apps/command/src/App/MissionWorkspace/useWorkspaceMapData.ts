import { boundsOf, type LngLat } from '@trace/geo';
import type { LkpPoint, Mission, MissionPolygon, Participant, Report, Sighting, Sos } from '@trace/schemas';
import { useMemo, useState } from 'react';
import { useParticipantTracks } from '../../mission/missionQueries';
import { toMapData } from '../../mission/toMapData';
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
  /** The spot chosen for a new sighting: it shows on the map before it is saved. */
  draftPosition: LngLat | null;
  /** The route of the searcher whose panel is open. */
  route: { participantId: string; positions: LngLat[] } | null;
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
  draftPosition,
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

  // Every assigned searcher's route and the ground searched so far, live: `participant.tracked` extends the routes.
  const assigned = useMemo(() => participants.filter((p) => p.polygonId !== null).map((p) => p.id), [participants]);
  const points = useParticipantTracks(mission.id, assigned);
  const overlay = useMemo(() => trackOverlay({ polygons, participants, points }), [polygons, participants, points]);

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
      draftPosition
        ? { ...saved, sightings: [...saved.sightings, { id: 'draft', position: draftPosition, label: 'תצפית חדשה' }] }
        : saved,
    [saved, draftPosition],
  );

  return { initialView, data };
}
