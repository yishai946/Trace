import { MAX_TRACK_POINTS, type TrackPointInput } from '@trace/schemas';
import { describe, expect, it, vi } from 'vitest';
import { triangle } from './fixtures';
import { EVENT_SAMPLE, flush, newState, tick, type Scenario, type State } from './simulate.scenario';
import type { SimulatedSearcher } from './simulate.searcher';

function fake() {
  const server: { polygonId: string | null; taskStatus: 'ready' | 'searching' | null } = {
    polygonId: null,
    taskStatus: null,
  };
  const methods = {
    name: 'test',
    participation: vi.fn(async () => ({ id: 'p', callsign: 1, status: 'assigned' as const, ...server })),
    polygons: vi.fn(async () => [{ id: 'a', geometry: triangle }]),
    search: vi.fn(async () => void (server.taskStatus = 'searching')),
    finishActivity: vi.fn(),
    track: vi.fn(),
    gps: vi.fn(),
    battery: vi.fn(),
    sos: vi.fn(),
    report: vi.fn(),
    sighting: vi.fn(),
    answerMessages: vi.fn(),
  };
  // The fake answers only the fields the scenarios read.
  const searcher = methods as unknown as SimulatedSearcher;
  const assign = () => Object.assign(server, { polygonId: 'a', taskStatus: 'ready' });
  const run = async (state: State, plays: Scenario, times: number) => {
    for (let i = 0; i < times; i++) await tick(searcher, state, plays);
  };
  return { server, methods, searcher, assign, run };
}

describe('simulator scenarios', () => {
  it('counts the event from the first tracked sample, however late the assignment comes', async () => {
    const { methods, assign, run } = fake();
    const state = newState();
    await run(state, 'sos', 10);
    expect(methods.sos).not.toHaveBeenCalled();
    assign();
    await run(state, 'sos', EVENT_SAMPLE);
    expect(methods.sos).toHaveBeenCalledTimes(1);
  });

  it('sends nothing while offline and everything afterwards', async () => {
    const { methods, searcher, assign, run } = fake();
    const state = newState();
    assign();
    await run(state, 'offline', EVENT_SAMPLE);
    vi.clearAllMocks();
    await run(state, 'offline', 4);
    expect(methods.answerMessages).not.toHaveBeenCalled();
    expect(methods.track).not.toHaveBeenCalled();
    await flush(searcher, state);
    expect(methods.track).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ length: 4 }));
    expect(state.kept).toEqual([]);
  });

  it('splits a long offline run into uploads the API accepts', async () => {
    const { methods, searcher } = fake();
    const point: TrackPointInput = { position: [35.12, 31.77], recordedAt: '2026-11-29T00:00:00Z', context: 'search' };
    const state = { ...newState(), kept: Array.from({ length: MAX_TRACK_POINTS + 1 }, () => point) };
    await flush(searcher, state);
    expect(methods.track).toHaveBeenCalledTimes(2);
  });

  it('keeps tracking for safety after an unassignment', async () => {
    const { server, methods, assign, run } = fake();
    const state = newState();
    assign();
    await run(state, 'walk', 1);
    Object.assign(server, { polygonId: null, taskStatus: null });
    await run(state, 'walk', 1);
    expect(methods.track).toHaveBeenLastCalledWith([expect.objectContaining({ context: 'safety' })]);
  });
});
