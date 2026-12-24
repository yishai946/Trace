import { describe, expect, it } from 'vitest';
import { fromItm, toItm } from '../itm';
import type { LngLat } from '../types';
import { distanceToRouteMeters, routeProgress } from '.';

const origin = toItm([35.123, 31.771]);
/** A point this many meters east and north of the origin. */
const at = (e: number, n: number): LngLat => fromItm({ easting: origin.easting + e, northing: origin.northing + n });

/** A stripe 200 m long running east, then back 30 m north of it. */
const route: LngLat[][] = [[at(0, 0), at(200, 0), at(200, 30), at(0, 30)]];
const length = (line: LngLat[]) =>
  line.reduce((sum, p, i) => {
    const next = line[i + 1];
    if (!next) return sum;
    const a = toItm(p);
    const b = toItm(next);
    return sum + Math.hypot(b.easting - a.easting, b.northing - a.northing);
  }, 0);

describe('routeProgress', () => {
  it('marks nothing walked without fixes', () => {
    const progress = routeProgress(route, [], 15);
    expect(progress.done).toEqual([]);
    expect(progress.doneShare).toBe(0);
    expect(progress.remaining).toHaveLength(1);
  });

  it('marks the part near the fixes as walked, and leaves the rest', () => {
    const walk = Array.from({ length: 21 }, (_, i) => at(i * 5, 3));
    const progress = routeProgress(route, walk, 15);
    expect(progress.done).toHaveLength(1);
    const doneLength = length(progress.done[0] ?? []);
    expect(doneLength).toBeGreaterThan(100);
    expect(doneLength).toBeLessThan(125);
    expect(progress.remaining).toHaveLength(1);
    expect(progress.doneShare).toBeGreaterThan(0.2);
    expect(progress.doneShare).toBeLessThan(0.3);
    // The two parts meet: the walked part ends where the rest begins.
    expect(progress.done[0]?.at(-1)).toEqual(progress.remaining[0]?.[0]);
  });

  it('counts a fix too far from the route as nothing walked', () => {
    expect(routeProgress(route, [at(100, 15)], 10).doneShare).toBe(0);
  });

  it('marks the whole route walked when every part was passed', () => {
    const walk = [
      ...Array.from({ length: 41 }, (_, i) => at(i * 5, 0)),
      ...Array.from({ length: 41 }, (_, i) => at(i * 5, 30)),
      at(200, 15),
    ];
    const progress = routeProgress(route, walk, 15);
    expect(progress.remaining).toEqual([]);
    expect(progress.doneShare).toBe(1);
  });
});

describe('distanceToRouteMeters', () => {
  it('measures to the nearest segment, not only the vertices', () => {
    expect(distanceToRouteMeters(at(100, -40), route)).toBeCloseTo(40, 0);
    expect(distanceToRouteMeters(at(100, 15), route)).toBeCloseTo(15, 0);
    expect(distanceToRouteMeters(at(260, 0), route)).toBeCloseTo(60, 0);
  });

  it('is Infinity for a route with no lines', () => {
    expect(distanceToRouteMeters(at(0, 0), [])).toBe(Infinity);
  });
});
