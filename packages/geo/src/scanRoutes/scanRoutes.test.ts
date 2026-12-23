import { describe, expect, it } from 'vitest';
import { scanRoutes, type TerrainSample } from '.';
import { frameOf } from './planar';
import { nearestSample } from './terrain';
import { distanceOutsideMeters, isInsidePolygon } from '../geometry';
import { fromItm, toItm } from '../itm';
import type { LngLat, Polygon } from '../types';

const ORIGIN = toItm([35.15, 31.77]);

/** A polygon from corners in meters east and north of a point near Jerusalem. */
function polygonOf(...rings: [number, number][][]): Polygon {
  return {
    type: 'Polygon',
    coordinates: rings.map((ring) =>
      [...ring, ring[0] ?? [0, 0]].map(([e, n]) =>
        fromItm({ easting: ORIGIN.easting + e, northing: ORIGIN.northing + n }),
      ),
    ),
  };
}

const local = (p: LngLat) => {
  const { easting, northing } = toItm(p);
  return { e: easting - ORIGIN.easting, n: northing - ORIGIN.northing };
};

const rectangle = polygonOf([
  [0, 0],
  [200, 0],
  [200, 400],
  [0, 400],
]);
const ell = polygonOf([
  [0, 0],
  [300, 0],
  [300, 100],
  [100, 100],
  [100, 300],
  [0, 300],
]);
const withHole = polygonOf(
  [
    [0, 0],
    [300, 0],
    [300, 300],
    [0, 300],
  ],
  [
    [100, 100],
    [200, 100],
    [200, 200],
    [100, 200],
  ],
);

const searchers = (...weights: number[]) => weights.map((weight, i) => ({ id: `s${i + 1}`, weight }));
const segmentsOf = (routes: ReturnType<typeof scanRoutes>) =>
  routes.features.flatMap((f) =>
    f.geometry.coordinates.flatMap((line) =>
      line.slice(1).map((p, i) => [local(line[i] as LngLat), local(p as LngLat)] as const),
    ),
  );

function distanceToSegment(p: { e: number; n: number }, [a, b]: readonly [typeof p, typeof p]) {
  const de = b.e - a.e;
  const dn = b.n - a.n;
  const t = Math.max(0, Math.min(1, ((p.e - a.e) * de + (p.n - a.n) * dn) / (de * de + dn * dn || 1)));
  return Math.hypot(p.e - (a.e + t * de), p.n - (a.n + t * dn));
}

/** The farthest any point of the polygon is from a route, sampled every 5 m. */
function worstGap(polygon: Polygon, routes: ReturnType<typeof scanRoutes>) {
  const segments = segmentsOf(routes);
  let worst = 0;
  for (let e = 2.5; e < 400; e += 5)
    for (let n = 2.5; n < 400; n += 5) {
      const point = fromItm({ easting: ORIGIN.easting + e, northing: ORIGIN.northing + n });
      if (!isInsidePolygon(point, polygon)) continue;
      worst = Math.max(worst, Math.min(...segments.map((s) => distanceToSegment({ e, n }, s))));
    }
  return worst;
}

const allPoints = (routes: ReturnType<typeof scanRoutes>) =>
  routes.features.flatMap((f) => f.geometry.coordinates.flat() as LngLat[]);
const seconds = (routes: ReturnType<typeof scanRoutes>) => routes.features.map((f) => f.properties.walkSeconds);

describe('scanRoutes (#604)', () => {
  it('gives each searcher one route, and covers the polygon at the stripe spacing', () => {
    const routes = scanRoutes({ polygon: rectangle, searchers: searchers(1, 1, 1), spacingMeters: 20 });
    expect(routes.features.map((f) => f.properties.searcherId)).toEqual(['s1', 's2', 's3']);
    expect(routes.features.every((f) => f.geometry.coordinates.length === 1)).toBe(true);
    expect(worstGap(rectangle, routes)).toBeLessThanOrEqual(10 + 1);
  });

  it('balances the walking time of the routes within 15%', () => {
    for (const polygon of [rectangle, ell, withHole]) {
      const times = seconds(scanRoutes({ polygon, searchers: searchers(1, 1, 1, 1), spacingMeters: 20 }));
      expect(Math.max(...times) / Math.min(...times)).toBeLessThanOrEqual(1.15);
    }
  });

  it('keeps every route inside the polygon, also around a bay and a hole', () => {
    for (const polygon of [rectangle, ell, withHole]) {
      const routes = scanRoutes({ polygon, searchers: searchers(1, 1), spacingMeters: 20 });
      for (const point of allPoints(routes)) expect(distanceOutsideMeters(point, polygon)).toBeLessThan(0.5);
      expect(worstGap(polygon, routes)).toBeLessThanOrEqual(20);
    }
  });

  it('gives a fitter searcher a longer route', () => {
    const [normal, fit] = scanRoutes({ polygon: rectangle, searchers: searchers(1, 1.25), spacingMeters: 20 }).features;
    expect(fit?.properties.walkSeconds).toBeGreaterThan((normal?.properties.walkSeconds ?? 0) * 1.15);
    expect(fit?.properties.lengthMeters).toBeGreaterThan(normal?.properties.lengthMeters ?? 0);
  });

  it('runs the stripes along the long axis on flat ground, and along the contours on a slope', () => {
    const direction = (routes: ReturnType<typeof scanRoutes>) => {
      let east = 0;
      let north = 0;
      for (const [a, b] of segmentsOf(routes)) {
        east += Math.abs(b.e - a.e);
        north += Math.abs(b.n - a.n);
      }
      return east > north ? 'east-west' : 'north-south';
    };
    expect(direction(scanRoutes({ polygon: rectangle, searchers: searchers(1), spacingMeters: 20 }))).toBe(
      'north-south',
    );

    // The ground rises 30 m per 100 m northwards: the contours run east-west.
    const slope: TerrainSample[] = [];
    for (let e = 0; e <= 200; e += 25)
      for (let n = 0; n <= 400; n += 25)
        slope.push({
          position: fromItm({ easting: ORIGIN.easting + e, northing: ORIGIN.northing + n }),
          elevationM: 500 + 0.3 * n,
          slopeDeg: 16.7,
          landCover: 'grass',
        });
    const routes = scanRoutes({ polygon: rectangle, searchers: searchers(1, 1), terrain: slope, spacingMeters: 20 });
    expect(direction(routes)).toBe('east-west');
    // Along the contours the walk is nearly flat; only the short moves between stripes climb.
    expect(Math.max(...routes.features.map((f) => f.properties.meanGradePercent))).toBeLessThan(10);
  });

  it('takes narrower stripes in a forest than on open ground', () => {
    const cover = (landCover: TerrainSample['landCover']): TerrainSample[] => [
      {
        position: fromItm({ easting: ORIGIN.easting + 100, northing: ORIGIN.northing + 200 }),
        elevationM: null,
        slopeDeg: null,
        landCover,
      },
    ];
    const spacing = (landCover: TerrainSample['landCover']) =>
      scanRoutes({ polygon: rectangle, searchers: searchers(1), terrain: cover(landCover) }).features[0]?.properties
        .spacingMeters;
    expect(spacing('tree')).toBe(15);
    expect(spacing('grass')).toBe(30);
    expect(spacing(null)).toBe(25);
  });

  it('starts the walk on the side nearest the trail', () => {
    const trail = [fromItm({ easting: ORIGIN.easting + 300, northing: ORIGIN.northing + 100 })];
    const first = scanRoutes({ polygon: rectangle, searchers: searchers(1, 1), accessPoints: trail, spacingMeters: 20 })
      .features[0]?.geometry.coordinates[0]?.[0];
    expect(local(first as LngLat).e).toBeGreaterThan(150);
  });

  it('gives no route without searchers', () => {
    expect(scanRoutes({ polygon: rectangle, searchers: [] }).features).toEqual([]);
  });

  it('finds the nearest terrain sample also when it lies in the next bucket', () => {
    const at = (e: number, n: number, slopeDeg: number): TerrainSample => ({
      position: fromItm({ easting: ORIGIN.easting + e, northing: ORIGIN.northing + n }),
      elevationM: null,
      slopeDeg,
      landCover: null,
    });
    const frame = frameOf(rectangle, 0);
    // Seen from (49, 5): 48 m to the sample in its own 50 m bucket, 2 m to the one just over the edge.
    const find = nearestSample(frame, [at(1, 5, 30), at(51, 5, 5)]);
    expect(find({ e: 49, n: 5 })?.slopeDeg).toBe(5);
    expect(nearestSample(frame, [at(1000, 1000, 5)])({ e: 0, n: 0 })).toBeNull();
  });
});
