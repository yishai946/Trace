import type { Participant, ParticipantTrack } from '@trace/schemas';
import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { mission, participants, polygonA } from '../mission/fixtures';
import { missionKeys } from '../mission/missionQueries';
import { applyEvent } from './applyEvent';

const [dana] = participants;
const missionId = mission.id;
const participantId = dana?.id ?? '';

const point = (n: number) => ({
  position: [35.1 + n / 1000, 31.7] as [number, number],
  recordedAt: `2026-10-03T12:0${n}:00.000Z`,
  accuracy: null,
  context: 'search' as const,
});

describe('applyEvent: searchers', () => {
  const move = (positionAt: string, change: object) => {
    const queryClient = new QueryClient();
    const searcher = { ...participants[0], offline: true, lastUpdateAt: null, ...change };
    queryClient.setQueryData(missionKeys.participants(missionId), [searcher]);
    applyEvent(queryClient, {
      type: 'participant.moved',
      missionId,
      participantId,
      searcherId: searcher.searcherId ?? '',
      position: [35.2, 31.8],
      positionAt,
    });
    return queryClient.getQueryData<Participant[]>(missionKeys.participants(missionId))?.[0];
  };

  it('moves the searcher, marks them online and stamps the update time', () => {
    const now = new Date().toISOString();
    expect(move(now, {})).toMatchObject({ position: [35.2, 31.8], positionAt: now, lastUpdateAt: now, offline: false });
  });

  it('keeps a newer battery time as the last update, and a late batch of old fixes offline', () => {
    const battery = new Date().toISOString();
    const result = move('2026-10-03T12:05:00.000Z', { lastUpdateAt: battery });
    expect(result).toMatchObject({ lastUpdateAt: battery, offline: true });
  });

  it.each([true, false])('sets Offline to %s when the searcher connects or drops', (offline) => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(missionKeys.participants(missionId), [{ ...participants[0], offline: !offline }]);
    applyEvent(queryClient, { type: 'participant.connectivity', missionId, participantId, offline });
    expect(queryClient.getQueryData<Participant[]>(missionKeys.participants(missionId))?.[0]?.offline).toBe(offline);
  });

  it('appends the new route points to a route that is open', () => {
    const queryClient = new QueryClient();
    const key = missionKeys.track(missionId, participantId);
    queryClient.setQueryData<ParticipantTrack>(key, { participantId, points: [point(1)] });

    applyEvent(queryClient, { type: 'participant.tracked', missionId, participantId, points: [point(2), point(3)] });

    expect(queryClient.getQueryData<ParticipantTrack>(key)?.points).toEqual([point(1), point(2), point(3)]);
  });

  it('does not duplicate a point that arrives twice', () => {
    const queryClient = new QueryClient();
    const key = missionKeys.track(missionId, participantId);
    queryClient.setQueryData<ParticipantTrack>(key, { participantId, points: [point(1), point(2)] });

    applyEvent(queryClient, { type: 'participant.tracked', missionId, participantId, points: [point(2), point(3)] });

    expect(queryClient.getQueryData<ParticipantTrack>(key)?.points).toEqual([point(1), point(2), point(3)]);
  });

  it('fetches the route again when points arrive while it is being fetched', async () => {
    const queryClient = new QueryClient();
    const key = missionKeys.track(missionId, participantId);
    let fetches = 0;
    let release = () => {};
    const gate = new Promise<void>((resolve) => (release = resolve));
    const observer = new QueryObserver(queryClient, {
      queryKey: key,
      queryFn: async () => {
        fetches += 1;
        await gate;
        return { participantId, points: [] };
      },
    });
    const unsubscribe = observer.subscribe(() => undefined);
    await vi.waitFor(() => expect(queryClient.isFetching({ queryKey: key })).toBe(1));
    applyEvent(queryClient, { type: 'participant.tracked', missionId, participantId, points: [point(1)] });
    release();
    await vi.waitFor(() => expect(fetches).toBe(2));
    unsubscribe();
  });

  it('leaves a route that was never opened alone', () => {
    const queryClient = new QueryClient();
    applyEvent(queryClient, { type: 'participant.tracked', missionId, participantId, points: [point(1)] });
    expect(queryClient.getQueryData(missionKeys.track(missionId, participantId))).toBeUndefined();
  });
});

describe('applyEvent: searched ground', () => {
  it('fetches the searched ground again when the server sends a polygon, as its ground may have grown', async () => {
    const queryClient = new QueryClient();
    const key = missionKeys.coverageCells(missionId);
    queryClient.setQueryData(key, []);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyEvent(queryClient, { type: 'polygon.saved', missionId, polygon: polygonA });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: key }, { cancelRefetch: false });
    expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
  });
});
