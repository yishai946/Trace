import { describe, expect, it } from 'vitest';
import { BLOCKED_SLOPE_DEGREES, scanRoutes, type TerrainSample } from '.';
import { fromItm, toItm } from '../itm';
import type { LngLat, Polygon } from '../types';

const ORIGIN = toItm([35.15, 31.77]);
const at = (e: number, n: number): LngLat => fromItm({ easting: ORIGIN.easting + e, northing: ORIGIN.northing + n });
const local = (p: LngLat) => {
  const { easting, northing } = toItm(p);
  return { e: easting - ORIGIN.easting, n: northing - ORIGIN.northing };
};

const square: Polygon = {
  type: 'Polygon',
  coordinates: [[at(0, 0), at(300, 0), at(300, 300), at(0, 300), at(0, 0)]],
};

/** Samples every 25 m over the square; `ground` says what each is. */
function terrain(ground: (e: number, n: number) => Partial<TerrainSample>): TerrainSample[] {
  const samples: TerrainSample[] = [];
  for (let e = 12.5; e < 300; e += 25)
    for (let n = 12.5; n < 300; n += 25)
      samples.push({
        position: at(e, n),
        elevationM: 500,
        slopeDeg: 5,
        landCover: 'grass',
        ...ground(e, n),
      });
  return samples;
}

const lake = (e: number, n: number) =>
  e > 100 && e < 200 && n > 100 && n < 200 ? { landCover: 'water' as const } : {};
const cliff = (e: number) => (e > 100 && e < 200 ? { slopeDeg: BLOCKED_SLOPE_DEGREES + 5 } : {});
const points = (routes: ReturnType<typeof scanRoutes>) =>
  routes.features.flatMap((f) => f.geometry.coordinates.flat().map(([lng = 0, lat = 0]): LngLat => [lng, lat]));

describe('scanRoutes on blocked ground (#974)', () => {
  it('lays no stripe through a lake, and says how much of the polygon that is', () => {
    const routes = scanRoutes({
      polygon: square,
      searchers: [
        { id: 'a', weight: 1 },
        { id: 'b', weight: 1 },
      ],
      terrain: terrain(lake),
      spacingMeters: 20,
    });
    expect(routes.features.every((f) => f.geometry.coordinates.length > 0)).toBe(true);
    for (const point of points(routes)) {
      const { e, n } = local(point);
      expect(e > 101 && e < 199 && n > 101 && n < 199).toBe(false);
    }
    // 4 of 12 x 12 cells are water: a ninth of the polygon.
    expect(routes.blockedShare).toBeCloseTo(16 / 144, 5);
    expect(routes.unknownShare).toBe(0);
  });

  it('keeps off ground steeper than the cautious limit', () => {
    const routes = scanRoutes({
      polygon: square,
      searchers: [{ id: 'a', weight: 1 }],
      terrain: terrain(cliff),
      spacingMeters: 20,
    });
    for (const point of points(routes)) expect(local(point).e > 101 && local(point).e < 199).toBe(false);
    expect(routes.blockedShare).toBeCloseTo(4 / 12, 5);
  });

  it('keeps off blocked ground also when the stripes start at a trail', () => {
    const routes = scanRoutes({
      polygon: square,
      searchers: [
        { id: 'a', weight: 1 },
        { id: 'b', weight: 1 },
      ],
      terrain: terrain(lake),
      accessPoints: [at(150, 0)],
      spacingMeters: 20,
    });
    for (const point of points(routes)) {
      const { e, n } = local(point);
      expect(e > 101 && e < 199 && n > 101 && n < 199).toBe(false);
    }
  });

  it('reports ground the terrain layers know nothing about, and checks nothing there', () => {
    const unknown = terrain((e) => (e < 100 ? { landCover: null, slopeDeg: null, elevationM: null } : {}));
    const routes = scanRoutes({ polygon: square, searchers: [{ id: 'a', weight: 1 }], terrain: unknown });
    expect(routes.unknownShare).toBeCloseTo(4 / 12, 5);
    expect(routes.blockedShare).toBe(0);
    expect(scanRoutes({ polygon: square, searchers: [{ id: 'a', weight: 1 }] }).unknownShare).toBe(1);
  });

  it('is unchanged on ground with nothing blocked', () => {
    const routes = scanRoutes({ polygon: square, searchers: [{ id: 'a', weight: 1 }], terrain: terrain(() => ({})) });
    expect(routes.blockedShare).toBe(0);
    expect(routes.unknownShare).toBe(0);
    expect(routes.features[0]?.properties.lengthMeters).toBeGreaterThan(2000);
  });

  it('gives no stripe at all where all the ground is blocked', () => {
    const routes = scanRoutes({
      polygon: square,
      searchers: [{ id: 'a', weight: 1 }],
      terrain: terrain(() => ({ landCover: 'water' })),
    });
    expect(points(routes)).toEqual([]);
    expect(routes.blockedShare).toBe(1);
  });

  it('blocks from the slope limit up, and not below it', () => {
    const at29 = scanRoutes({
      polygon: square,
      searchers: [{ id: 'a', weight: 1 }],
      terrain: terrain(() => ({ slopeDeg: BLOCKED_SLOPE_DEGREES - 0.1 })),
    });
    const at30 = scanRoutes({
      polygon: square,
      searchers: [{ id: 'a', weight: 1 }],
      terrain: terrain(() => ({ slopeDeg: BLOCKED_SLOPE_DEGREES })),
    });
    expect(at29.blockedShare).toBe(0);
    expect(at30.blockedShare).toBe(1);
  });
});

describe('scanRoutes over ground already searched (#1049)', () => {
  const covered: LngLat[] = [];
  // A band 40 m wide across the middle of the square, as hex centers every 6 m.
  for (let e = 0; e <= 300; e += 6) for (let n = 130; n <= 170; n += 6) covered.push(at(e, n));

  it('lays no stripe over covered ground, and still gives the rest', () => {
    const routes = scanRoutes({
      polygon: square,
      searchers: [
        { id: 'a', weight: 1 },
        { id: 'b', weight: 1 },
      ],
      covered,
      spacingMeters: 20,
    });
    expect(points(routes).length).toBeGreaterThan(0);
    for (const point of points(routes)) expect(local(point).n > 134 && local(point).n < 166).toBe(false);
  });

  it('is unchanged without covered ground', () => {
    const plain = scanRoutes({ polygon: square, searchers: [{ id: 'a', weight: 1 }], spacingMeters: 20 });
    const empty = scanRoutes({ polygon: square, searchers: [{ id: 'a', weight: 1 }], spacingMeters: 20, covered: [] });
    expect(empty.features[0]?.properties.lengthMeters).toBe(plain.features[0]?.properties.lengthMeters);
  });
});
