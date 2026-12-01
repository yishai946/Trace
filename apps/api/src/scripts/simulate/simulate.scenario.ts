import { trackContextOf } from '@trace/domain';
import type { LngLat } from '@trace/geo';
import { MAX_TRACK_POINTS, type PolygonGeometry, type TrackPointInput } from '@trace/schemas';
import { stepInside, stepOutside } from './simulate.motion';
import type { SimulatedSearcher } from './simulate.searcher';

export const SCENARIOS = [
  'walk',
  'outside',
  'gps-lost',
  'silent',
  'offline',
  'low-battery',
  'sos',
  'report',
  'sighting',
  'finish',
] as const;
export type Scenario = (typeof SCENARIOS)[number];

/** A scenario's event comes on this sample, counted from the searcher's first tracked one. */
export const EVENT_SAMPLE = 3;

export interface State {
  /** Samples taken since tracking began. */
  samples: number;
  position: LngLat | null;
  polygon: PolygonGeometry | null;
  taskStatus: Parameters<typeof trackContextOf>[0];
  battery: number;
  /** Points kept while offline, sent together at the end. */
  kept: TrackPointInput[];
}

export const newState = (): State => ({
  samples: 0,
  position: null,
  polygon: null,
  taskStatus: null,
  battery: 90,
  kept: [],
});

/** Takes the next point of the walk, as the phone's GPS would. */
function sample(state: State, polygon: PolygonGeometry, plays: Scenario): TrackPointInput {
  state.samples += 1;
  state.battery = Math.max(1, state.battery - (plays === 'low-battery' ? 15 : 1));
  state.position =
    plays === 'outside' && state.samples >= EVENT_SAMPLE
      ? stepOutside(state.samples - EVENT_SAMPLE, polygon)
      : stepInside(state.position, polygon);
  return {
    position: state.position,
    recordedAt: new Date().toISOString(),
    accuracy: 8,
    context: trackContextOf(state.taskStatus),
  };
}

/**
 * Reads the searcher's assignment and starts a ready search. Answers the polygon to walk, or null while not tracking.
 * Like Field, tracking goes on after an unassignment until the activity ends.
 */
async function sync(searcher: SimulatedSearcher, state: State): Promise<PolygonGeometry | null> {
  await searcher.answerMessages();
  let me = await searcher.participation();
  if (me.status === 'ended') return null;
  const assigned = (await searcher.polygons()).find((p) => p.id === me.polygonId)?.geometry;
  if (assigned && me.taskStatus === 'ready') {
    // Refused while the mission is paused: the refusal is thrown and the next tick tries again.
    if (state.samples === 0) await searcher.search('start');
    else await searcher.search('start').catch(() => undefined);
    me = await searcher.participation();
  }
  state.taskStatus = me.taskStatus;
  const started = assigned !== undefined && me.taskStatus !== 'ready';
  if (state.samples === 0 && !started) return null;
  state.polygon = assigned ?? state.polygon;
  return state.polygon;
}

async function event(searcher: SimulatedSearcher, plays: Scenario, point: TrackPointInput) {
  if (plays === 'sos') {
    const position = { type: 'Point' as const, coordinates: point.position };
    const location = { position, recordedAt: point.recordedAt, accuracy: point.accuracy };
    await searcher.sos({ message: 'SOS מדומה', location });
  }
  if (plays === 'report') await searcher.report(point.position);
  if (plays === 'sighting') await searcher.sighting(point.position);
  if (plays === 'finish') {
    await searcher.search('finish');
    await searcher.finishActivity();
  }
}

export async function tick(searcher: SimulatedSearcher, state: State, plays: Scenario): Promise<void> {
  const past = state.samples >= EVENT_SAMPLE;
  if (plays === 'silent' && past) return;
  // Offline nothing reaches the server and nothing is read from it; the walk goes on with what the phone has.
  if (plays === 'offline' && past && state.polygon) {
    state.kept.push(sample(state, state.polygon, plays));
    return;
  }
  const polygon = await sync(searcher, state);
  if (!polygon) return console.info(`${searcher.name}: not tracking (no assignment, or the activity ended)`);
  const point = sample(state, polygon, plays);
  await searcher.battery(state.battery);
  if (plays === 'gps-lost' && state.samples >= EVENT_SAMPLE) {
    if (state.samples === EVENT_SAMPLE) await searcher.gps(false);
    return;
  }
  await searcher.track([point]);
  if (state.samples === EVENT_SAMPLE) await event(searcher, plays, point);
}

/** Sends the points kept while offline, in uploads the API accepts. */
export async function flush(searcher: SimulatedSearcher, state: State): Promise<void> {
  while (state.kept.length > 0) {
    await searcher.track(state.kept.slice(0, MAX_TRACK_POINTS));
    state.kept.splice(0, MAX_TRACK_POINTS);
  }
}
