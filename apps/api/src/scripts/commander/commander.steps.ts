import {
  MessageList,
  Mission,
  ParticipantList,
  ParticipantTrack,
  ReportList,
  SightingList,
  SosList,
  type Participant,
} from '@trace/schemas';
import type { CommanderClient } from './commander.client';
import {
  type Verdict,
  verifyAck,
  verifyLocation,
  verifyReport,
  verifySearcher,
  verifySighting,
  verifySos,
} from './commander.verify';

export interface State {
  /** The API the mission lives on: another API cannot use its ids. */
  api: string;
  missionId: string;
  joinCode: string;
  polygons: { A: string; B: string };
}

const square = (west: number, south: number, size: number) => ({
  type: 'Polygon' as const,
  coordinates: [
    [
      [west, south],
      [west + size, south],
      [west + size, south + size],
      [west, south + size],
      [west, south],
    ],
  ],
});
/** Polygon A is where the first searcher walks; B is the one they are moved to. */
const AREAS = { A: square(35.122, 31.77, 0.012), B: square(35.15, 31.79, 0.012) };
/** The middle of polygon A, for the emulator's mock GPS. */
export const CENTER_OF_A = { lng: 35.128, lat: 31.776 };
const here = () => new Date().toISOString();
const base = (state: State) => `/missions/${state.missionId}`;

export const isPolygon = (name: string): name is 'A' | 'B' => name === 'A' || name === 'B';

export async function start(client: CommanderClient, api: string): Promise<State> {
  const mission = await client.createMission({
    name: `בדיקת Field ${here().slice(0, 16)}`,
    missingPerson: {},
    rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
    lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: here() },
  });
  const a = await client.createPolygon(mission.id, { name: 'A', geometry: AREAS.A });
  const b = await client.createPolygon(mission.id, { name: 'B', geometry: AREAS.B });
  return { api, missionId: mission.id, joinCode: mission.joinCode, polygons: { A: a.id, B: b.id } };
}

async function participantOf(client: CommanderClient, state: State, callsign: number): Promise<Participant> {
  const list = await client.read(`${base(state)}/participants`, ParticipantList);
  const found = list.find((p) => p.callsign === callsign);
  if (!found) {
    throw new Error(`No searcher with callsign ${callsign} in the mission (joined: ${list.map((p) => p.callsign)})`);
  }
  return found;
}

export async function assign(client: CommanderClient, state: State, callsign: number, polygon: 'A' | 'B') {
  const p = await participantOf(client, state, callsign);
  await client.call('PUT', `${base(state)}/participants/${p.id}/assignment`, { polygonId: state.polygons[polygon] });
}

/** Grows polygon A: searchers keep their place (the warning is confirmed at once). */
export const reshape = (client: CommanderClient, state: State) =>
  client.updatePolygon(state.missionId, state.polygons.A, {
    geometry: square(35.122, 31.77, 0.016),
    confirmSearchersOutside: true,
  });

export async function message(client: CommanderClient, state: State, urgency: string, body: string, callsign?: number) {
  const target =
    callsign === undefined
      ? { kind: 'mission' }
      : { kind: 'searcher', participantId: (await participantOf(client, state, callsign)).id };
  await client.call('POST', `${base(state)}/messages`, { target, urgency, body });
}

export const missionAction = (client: CommanderClient, state: State, action: 'pause' | 'resume') =>
  client.call('POST', `${base(state)}/${action}`);

export const endLocated = (client: CommanderClient, state: State) =>
  client.call('POST', `${base(state)}/end-located`, {
    position: { type: 'Point', coordinates: [CENTER_OF_A.lng, CENTER_OF_A.lat] },
    locatedAt: here(),
    note: 'נמצא בבדיקה',
  });

export const stop = (client: CommanderClient, state: State) =>
  client.call('POST', `${base(state)}/stop`, { reason: 'search_exhausted' });

export async function remove(client: CommanderClient, state: State, callsign: number) {
  await client.call('POST', `${base(state)}/participants/${(await participantOf(client, state, callsign)).id}/end`);
}

export const missionStatus = async (client: CommanderClient, state: State) =>
  (await client.read(base(state), Mission)).status;

export async function verify(
  client: CommanderClient,
  state: State,
  what: string,
  callsign?: number,
  expected?: string,
): Promise<Verdict> {
  const path = base(state);
  switch (what) {
    case 'sos':
      return verifySos(await client.read(`${path}/sos`, SosList), callsign);
    case 'report':
      return verifyReport(await client.read(`${path}/reports`, ReportList), callsign);
    case 'sighting':
      return verifySighting(await client.read(`${path}/sightings`, SightingList), callsign);
    case 'ack':
      return verifyAck(await client.read(`${path}/messages`, MessageList), callsign);
    case 'location': {
      if (callsign === undefined) throw new Error('verify location needs a callsign');
      const p = await participantOf(client, state, callsign);
      const track = await client.read(`${path}/participants/${p.id}/track`, ParticipantTrack);
      return verifyLocation(p, track.points.length);
    }
    case 'searcher': {
      if (callsign === undefined || !expected) throw new Error('verify searcher needs a callsign and a status');
      return verifySearcher(await participantOf(client, state, callsign), expected);
    }
    default:
      throw new Error(`Unknown verify target "${what}"`);
  }
}
