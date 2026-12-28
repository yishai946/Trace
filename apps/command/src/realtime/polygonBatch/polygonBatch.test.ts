import { QueryClient } from '@tanstack/react-query';
import type { MissionPolygon } from '@trace/schemas';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { missionKeys } from '../../mission/missionQueries';
import { POLYGON_BATCH_MS, upsertPolygonSoon } from '.';

const polygon = (id: string) => ({ id, name: id }) as MissionPolygon;

describe('upsertPolygonSoon', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('writes the polygons of one save together, after a moment', () => {
    const queryClient = new QueryClient();
    const key = missionKeys.polygons('m1');
    queryClient.setQueryData<MissionPolygon[]>(key, [polygon('old')]);
    for (const id of ['a', 'b', 'c']) upsertPolygonSoon(queryClient, 'm1', polygon(id));
    expect(queryClient.getQueryData<MissionPolygon[]>(key)?.map((p) => p.id)).toEqual(['old']);
    vi.advanceTimersByTime(POLYGON_BATCH_MS);
    expect(queryClient.getQueryData<MissionPolygon[]>(key)?.map((p) => p.id)).toEqual(['old', 'a', 'b', 'c']);
  });
});
