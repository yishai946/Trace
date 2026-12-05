import { describe, expect, it } from 'vitest';
import { appendRoute, clearRoute, routeForSos } from '.';

const mission = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const start = Date.now() - 60 * 60 * 1000;
const fix = (second: number, step: number, accuracy = 5) => ({
  coords: { latitude: 31.78, longitude: 35.13 + step * 0.0001, accuracy },
  timestamp: start + second * 1000,
});

describe('route log', () => {
  it('returns the mission route in order, filtered and without other missions', async () => {
    await appendRoute(mission, [fix(10, 1), fix(0, 0), fix(20, 2), fix(30, 3, 80)]);
    await appendRoute(other, [fix(0, 0), fix(10, 1)]);
    const route = await routeForSos(mission);
    expect(route.map((p) => p.recordedAt)).toEqual([0, 10, 20].map((s) => new Date(start + s * 1000).toISOString()));
    await clearRoute(mission);
    expect(await routeForSos(mission)).toEqual([]);
    expect(await routeForSos(other)).toHaveLength(2);
    await clearRoute(other);
  });

  it('thins a long route to what an SOS can carry', async () => {
    const fixes = Array.from({ length: 1200 }, (_, i) => fix(i * 5, i));
    await appendRoute(mission, fixes);
    const route = await routeForSos(mission);
    expect(route.length).toBeLessThanOrEqual(500);
    expect(route.length).toBeGreaterThan(100);
    await clearRoute(mission);
  });
});
