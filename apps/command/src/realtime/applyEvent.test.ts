import type { MissionEvent, Participant } from '@trace/schemas';
import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { mission, participants, polygonA } from '../mission/fixtures';
import { missionKeys } from '../mission/missionQueries';
import { applyEvent } from './applyEvent';

const [dana] = participants;
const missionId = mission.id;
const participantId = dana?.id ?? '';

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
});

describe('applyEvent: searched ground', () => {
  it('fetches the searched ground again when the server sends a polygon, as its ground may have grown', async () => {
    const queryClient = new QueryClient();
    const key = missionKeys.coverageCells(missionId);
    queryClient.setQueryData(key, []);
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    applyEvent(queryClient, { type: 'polygon.saved', missionId, polygon: polygonA });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: key });
    expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
  });
});

describe('applyEvent: scan routes', () => {
  const scanRoutes = {
    polygonId: polygonA.id,
    spacingMeters: 25,
    approvedAt: '2026-12-23T20:00:00.000Z',
    stale: false,
    routes: [],
  };

  it('caches the scan routes a commander approved', () => {
    const queryClient = new QueryClient();
    applyEvent(queryClient, { type: 'scan-routes.saved', missionId, scanRoutes });
    expect(queryClient.getQueryData(missionKeys.scanRoutes(missionId, polygonA.id))).toEqual(scanRoutes);
  });

  const events: [string, MissionEvent][] = [
    ['polygon.saved', { type: 'polygon.saved', missionId, polygon: polygonA }],
    ...participants
      .slice(0, 1)
      .map((participant): [string, MissionEvent] => [
        'participant.updated',
        { type: 'participant.updated', missionId, participant },
      ]),
  ];
  it.each(events)('refetches the scan routes after %s, which can make them not current', (_, event) => {
    const queryClient = new QueryClient();
    const key = missionKeys.scanRoutes(missionId, polygonA.id);
    queryClient.setQueryData(key, scanRoutes);
    applyEvent(queryClient, event);
    expect(queryClient.getQueryState(key)?.isInvalidated).toBe(true);
  });
});

describe('applyEvent: a searcher list still being fetched', () => {
  it('does not let an answer from before the change undo a live update', async () => {
    const queryClient = new QueryClient();
    const key = missionKeys.participants(missionId);
    const searcher = dana as Participant;
    const ready: Participant = { ...searcher, taskStatus: 'ready' };
    const searching: Participant = { ...searcher, taskStatus: 'searching' };
    queryClient.setQueryData(key, [ready]);
    let answer: (list: Participant[]) => void = () => {};
    const late = queryClient.fetchQuery({
      queryKey: key,
      queryFn: () => new Promise<Participant[]>((resolve) => (answer = resolve)),
      staleTime: 0,
    });
    late.catch(() => {});

    applyEvent(queryClient, { type: 'participant.updated', missionId, participant: searching });
    answer([ready]);
    await new Promise((resolve) => setTimeout(resolve));

    expect(queryClient.getQueryData<Participant[]>(key)).toEqual([searching]);
  });
});

describe('applyEvent: probability map', () => {
  it('reads the probability map again when a new version is announced', () => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const event: MissionEvent = {
      type: 'probability.updated',
      missionId,
      version: 3,
      createdAt: '2026-12-25T10:00:00.000Z',
      updatedAt: '2026-12-25T10:00:00.000Z',
    };
    applyEvent(queryClient, event);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: missionKeys.probability(missionId) });
  });

  it.each(['lkp.changed', 'mission.updated', 'sighting.saved'] as const)('reads it again on %s, an input', (type) => {
    const queryClient = new QueryClient();
    const invalidate = vi.spyOn(queryClient, 'invalidateQueries');
    const lkp = { position: [34.78, 32.08], observedAt: '2026-12-25T10:00:00.000Z' };
    applyEvent(queryClient, { type, missionId, lkp, mission: {}, sighting: { id: 's' } } as never);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: missionKeys.probability(missionId) });
  });
});
