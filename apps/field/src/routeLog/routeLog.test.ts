import { afterEach, describe, expect, it } from 'vitest';
import { appendRoute, clearRoutes, ROUTE_KEEP_MILLISECONDS, routeForSos, thin, walkedPoints } from '.';

const mission = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const start = Date.now() - 60 * 60 * 1000;
const fix = (second: number, step: number, accuracy = 5) => ({
  coords: { latitude: 31.78, longitude: 35.13 + step * 0.0001, accuracy },
  timestamp: start + second * 1000,
});
const iso = (second: number) => new Date(start + second * 1000).toISOString();

afterEach(() => clearRoutes());

describe('route log', () => {
  it('returns the mission route in order, without coarse fixes or other missions', async () => {
    await appendRoute(mission, [fix(10, 1), fix(0, 0), fix(20, 2), fix(30, 3, 80)]);
    await appendRoute(other, [fix(0, 0)]);
    const route = await routeForSos(mission);
    expect(route.map((p) => p.recordedAt)).toEqual([iso(0), iso(10), iso(20)]);
    expect(route[1]?.position[1]).toBe(31.78);
    expect(await routeForSos(other)).toHaveLength(1);
  });

  it('gives where the searcher walked, oldest first, only from fixes precise enough to place a stripe (#606)', async () => {
    await appendRoute(mission, [fix(10, 1), fix(0, 0), fix(20, 2, 15), fix(30, 3, 80)]);
    expect(await walkedPoints(mission)).toEqual([
      [35.13, 31.78],
      [35.13 + 0.0001, 31.78],
    ]);
    // The SOS route keeps the 15 m fix: it is precise enough to show where the searcher went.
    expect(await routeForSos(mission)).toHaveLength(3);
  });

  it('forgets every route when cleared', async () => {
    await appendRoute(mission, [fix(0, 0)]);
    await appendRoute(other, [fix(0, 0)]);
    await clearRoutes();
    expect(await routeForSos(mission)).toEqual([]);
    expect(await routeForSos(other)).toEqual([]);
  });

  it('neither sends nor keeps points older than the limit', async () => {
    const old = { ...fix(0, 0), timestamp: Date.now() - ROUTE_KEEP_MILLISECONDS - 60_000 };
    await appendRoute(mission, [old, fix(0, 1)]);
    expect(await routeForSos(mission)).toHaveLength(1);
  });

  it('thins a long route to what an SOS can carry, keeping the first and the newest point', async () => {
    await appendRoute(
      mission,
      Array.from({ length: 1200 }, (_, i) => fix(i * 2, i)),
    );
    const route = await routeForSos(mission);
    expect(route).toHaveLength(500);
    expect(route[0]?.recordedAt).toBe(iso(0));
    expect(route.at(-1)?.recordedAt).toBe(iso(1199 * 2));
  });
});

describe('thin', () => {
  it('keeps a short list as it is', () => {
    expect(thin([1, 2, 3], 5)).toEqual([1, 2, 3]);
  });

  it('spreads the kept points evenly', () => {
    expect(thin([0, 1, 2, 3, 4, 5, 6, 7, 8], 3)).toEqual([0, 4, 8]);
  });
});
