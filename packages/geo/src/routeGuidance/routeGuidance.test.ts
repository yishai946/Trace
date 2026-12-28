import { describe, expect, it } from 'vitest';
import { routeGuidance, type RouteGuidanceInput } from '.';
import { fromItm, toItm } from '../itm';
import type { LngLat } from '../types';

const ORIGIN = toItm([35.15, 31.77]);
const at = (e: number, n: number): LngLat => fromItm({ easting: ORIGIN.easting + e, northing: ORIGIN.northing + n });
/** A line from point to point, with a point every 5 m like a proposed route. */
function line(...corners: [number, number][]): LngLat[] {
  const out: LngLat[] = [];
  corners.forEach(([e, n], i) => {
    const next = corners[i + 1];
    if (!next) {
      out.push(at(e, n));
      return;
    }
    const count = Math.max(1, Math.round(Math.hypot(next[0] - e, next[1] - n) / 5));
    for (let k = 0; k < count; k += 1) out.push(at(e + ((next[0] - e) * k) / count, n + ((next[1] - n) * k) / count));
  });
  return out;
}

// East along n=0, up 30 m, back west along n=30.
const stripes = line([0, 0], [200, 0], [200, 30], [0, 30]);
const settings = {
  walkedRadiusMeters: 7,
  offRouteMeters: 60,
  backOnRouteMeters: 30,
  breakMeters: 60,
  turnWithinMeters: 30,
};
const guide = (change: Partial<RouteGuidanceInput>) =>
  routeGuidance({ lines: [stripes], position: at(0, 0), walked: [], ...settings, ...change });
const walkedTo = (e: number) => line([0, 0], [e, 0]);

describe('routeGuidance (#1032)', () => {
  it('tells to walk on to the end of the stripe, with the way left and the share done', () => {
    const g = guide({ position: at(50, 0), walked: walkedTo(50) });
    expect(g).toMatchObject({ state: 'on', turn: 'left' });
    // The stripe ends 150 m on, give or take the 7 m around the last walked point.
    expect(Math.abs(g.distanceMeters - 150)).toBeLessThanOrEqual(10);
    expect(g.remainingMeters).toBeGreaterThan(350);
    expect(g.doneShare).toBeGreaterThan(0.1);
  });

  it('tells of the turn when it is near, and which way it turns', () => {
    expect(guide({ position: at(185, 0), walked: walkedTo(185) })).toMatchObject({ state: 'turn', turn: 'left' });
    const right = line([0, 0], [200, 0], [200, -30], [0, -30]);
    expect(guide({ lines: [right], position: at(190, 0), walked: walkedTo(190) })).toMatchObject({
      state: 'turn',
      turn: 'right',
    });
  });

  it('says off route with the distance and the compass bearing to the route', () => {
    const g = guide({ position: at(100, -80), walked: walkedTo(100) });
    expect(g).toMatchObject({ state: 'off', distanceMeters: 80, bearingDegrees: 0 });
  });

  it('is done when the whole route was walked', () => {
    expect(guide({ position: at(0, 30), walked: stripes })).toMatchObject({ state: 'done', remainingMeters: 0 });
  });

  it('gives a break, with a distance and a bearing but no path, when the next part is far', () => {
    // Two parts with a gap of 150 m between them, as when water lies between.
    const first = line([0, 0], [100, 0]);
    const second = line([250, 0], [350, 0]);
    const g = guide({ lines: [first, second], position: at(100, 0), walked: first });
    expect(g).toMatchObject({ state: 'break', distanceMeters: 150, bearingDegrees: 90 });
  });

  it('guides along the part the searcher is on, not back to the first unwalked point', () => {
    // Started mid-route at the second stripe: nothing before it was walked.
    const g = guide({ position: at(100, 30), walked: line([200, 30], [100, 30]) });
    expect(g.state).toBe('on');
    expect(Math.abs(g.distanceMeters - 100)).toBeLessThanOrEqual(10);
  });

  it('counts a skipped stripe as still to walk', () => {
    const g = guide({ position: at(0, 30), walked: walkedTo(200).concat(line([200, 0], [200, 30])) });
    expect(g.remainingMeters).toBeGreaterThan(150);
  });

  it('stays off the route until back near it, not flipping at the edge', () => {
    const near = { position: at(100, -45), walked: walkedTo(100) };
    expect(guide(near).state).not.toBe('off');
    expect(guide({ ...near, previous: 'off' })).toMatchObject({ state: 'off', distanceMeters: 45 });
    expect(guide({ position: at(100, -20), walked: walkedTo(100), previous: 'off' }).state).not.toBe('off');
  });

  it('gives the point to show on the map when off the route or at a break', () => {
    const off = guide({ position: at(100, -80), walked: walkedTo(100) });
    expect(off.targetPoint).not.toBeNull();
    const first = line([0, 0], [100, 0]);
    const second = line([250, 0], [350, 0]);
    const rest = guide({ lines: [first, second], position: at(100, 0), walked: first });
    expect(rest.targetPoint?.[0]).toBeGreaterThan(at(100, 0)[0]);
    expect(guide({ position: at(50, 0), walked: walkedTo(50) }).targetPoint).toBeNull();
  });
});
