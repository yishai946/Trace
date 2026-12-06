import { isActiveInPolygon, polygonDisplayStatus } from '@trace/domain';
import { TRACK_MAX_GAP_SECONDS, type LngLat } from '@trace/geo';
import {
  emptyMissionMapData,
  type MapCoverage,
  type MapGrid,
  type MapTrack,
  type MapUnit,
  type MissionMapData,
} from '@trace/map';
import type { LkpPoint, Mission, MissionPolygon, Participant, Report, Sighting, Sos } from '@trace/schemas';
import { timeLabel } from '../timeLabel';

interface MapDataSource {
  mission: Mission;
  polygons: MissionPolygon[];
  participants: Participant[];
  sightings: Sighting[];
  reports: Report[];
  /** The mission's SOS; the active ones with a location are marked. The Reports screens leave it out. */
  sos?: Sos[];
  /** The LKP history, newest first. */
  lkps: LkpPoint[];
  selectedPolygonId: string | null;
  /** The polygon being reshaped is drawn by the editor, so the overlay hides it. */
  editingPolygonId: string | null;
  /** The route of the searcher whose panel is open (UC-C10); drawn on the map. */
  route?: { participantId: string; positions: LngLat[] } | null;
  /** Every searcher's route in the color of their polygon, and the covered cells in each polygon (UC-S02). */
  tracks?: MapTrack[];
  coverage?: MapCoverage[];
  /** The hex grid of each polygon, faint when zoomed in. */
  grid?: MapGrid[];
}

/** The route of an SOS in walked pieces: a gap longer than the track filter's breaks the line (decision 103). */
export function trackPieces(track: Sos['track']): LngLat[][] {
  const pieces: LngLat[][] = [];
  let last = -Infinity;
  for (const point of track) {
    const at = new Date(point.recordedAt).getTime();
    if (at - last > TRACK_MAX_GAP_SECONDS * 1000 || pieces.length === 0) pieces.push([]);
    pieces.at(-1)?.push(point.position);
    last = at;
  }
  return pieces;
}

const unitState = (p: Participant): MapUnit['state'] =>
  p.offline ? 'offline' : p.gpsUnavailableSince ? 'warning' : 'normal';

/** What the map shows for a mission from the server's mission, polygons and participants. */
export function toMapData({
  mission,
  polygons,
  participants,
  sightings,
  reports,
  sos = [],
  lkps,
  selectedPolygonId,
  editingPolygonId,
  route = null,
  tracks = [],
  coverage = [],
  grid = [],
}: MapDataSource): MissionMapData {
  return {
    ...emptyMissionMapData,
    polygons: polygons
      .filter((p) => p.id !== editingPolygonId)
      .map((p) => ({
        id: p.id,
        name: p.name,
        status: polygonDisplayStatus(p.status, participants.filter((x) => isActiveInPolygon(x, p.id)).length),
        coverage: p.coverage,
        geometry: p.geometry,
        selected: p.id === selectedPolygonId,
      })),
    // Offline (no live connection and no recent update) wins over a GPS warning. Battery and out-of-polygon warnings
    // wait for their alert rules (UC-S04).
    units: participants.flatMap((p) =>
      p.position && p.status !== 'ended'
        ? [{ id: p.id, callsign: p.callsign, state: unitState(p), position: p.position }]
        : [],
    ),
    tracks:
      route && !tracks.some((t) => t.unitId === route.participantId)
        ? [...tracks, { unitId: route.participantId, status: 'active', positions: route.positions }]
        : tracks,
    coverage,
    grid,
    lkp: mission.lkp
      ? {
          id: 'lkp',
          position: mission.lkp.position.coordinates,
          time: timeLabel(mission.lkp.observedAt),
        }
      : null,
    lkpHistory: lkps
      .filter((p) => !p.current)
      .map((p) => ({
        id: p.id,
        position: p.position.coordinates,
        time: timeLabel(p.observedAt),
      })),
    // An accepted sighting is drawn as the LKP or as a past LKP, so it does not also show as a diamond.
    sightings: sightings
      .filter((s) => s.lkpDecision !== 'accepted')
      .map((s) => {
        const time = timeLabel(s.observedAt);
        return {
          id: s.id,
          position: s.position.coordinates,
          time,
          label: `${s.number} ${time}`,
          suggested: s.lkpCandidate,
        };
      }),
    rally: mission.rallyPoint.coordinates,
    // New and Handled reports both stay on the map (decision 81).
    reports: reports.map((r) => ({
      id: r.id,
      position: r.position.coordinates,
      time: timeLabel(r.reportedAt),
      hazard: r.type === 'hazard',
      located: r.type === 'located',
    })),
    sos: sos.flatMap((s) => {
      const track = trackPieces(s.track);
      // Without a location, the newest point of the route the phone sent still places the call.
      const position = s.location?.position.coordinates ?? track.at(-1)?.at(-1);
      return s.status === 'active' && position ? [{ id: s.id, position, callsign: s.sender.callsign, track }] : [];
    }),
  };
}
