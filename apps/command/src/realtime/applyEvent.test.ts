import type { Participant } from '@trace/schemas';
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
