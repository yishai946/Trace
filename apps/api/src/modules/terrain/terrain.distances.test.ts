import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb } from '../../db';
import { TEST_DATABASE_URL } from '../../testing/testing.config';
import { distancesToTerrain, distancesToTerrainAtPoints } from './terrain.distances';
import { ASHKELON_DUNES, clearTerrain, insertTerrainFixture } from './fixtures';

const { db, close } = createDb(TEST_DATABASE_URL);
/** Metres in one degree of latitude. */
const LAT_DEGREE = 111_195;
/** Metres in `degrees` of longitude at latitude `lat`. */
const east = (degrees: number, lat: number) => degrees * 111_320 * Math.cos((lat * Math.PI) / 180);
const diagonal = (north: number, eastMeters: number) => Math.hypot(north * LAT_DEGREE, eastMeters);

describe('distancesToTerrain', () => {
  beforeAll(async () => {
    await clearTerrain(db);
    await insertTerrainFixture(db, ASHKELON_DUNES);
  });
  afterAll(async () => {
    await clearTerrain(db);
    await close();
  });

  it('measures in metres to the nearest road, trail, waterway, water, coastline and building', async () => {
    const result = await distancesToTerrain(db, { lon: 34.5552, lat: 31.641 });
    // 0.001° north of the road at 31.640 and 0.003° south of the track at 31.644.
    expect(result.road).toBeCloseTo(0.001 * LAT_DEGREE, -1);
    expect(result.trail).toBeCloseTo(0.003 * LAT_DEGREE, -1);
    // The pond's south-west corner is 0.001° north and 0.0008° east, the building's 0.004° north and 0.0017° west.
    expect(result.water).toBeCloseTo(diagonal(0.001, east(0.0008, 31.641)), -1);
    expect(result.building).toBeCloseTo(diagonal(0.004, east(0.0017, 31.641)), -1);
    // The stream starts 0.005° south and 0.0008° east; the coast is the meridian 34.54, 0.0152° west.
    expect(result.waterway).toBeCloseTo(diagonal(0.005, east(0.0008, 31.641)), -1);
    expect(result.coastline).toBeCloseTo(east(0.0152, 31.641), -1);
  });

  it('picks the nearer of two features of the same layer', async () => {
    const nearFootway = await distancesToTerrain(db, { lon: 34.553, lat: 31.6481 });
    expect(nearFootway.trail).toBeCloseTo(0.0001 * LAT_DEGREE, -1);
  });

  it('is zero on a feature and inside a polygon', async () => {
    const onRoad = await distancesToTerrain(db, { lon: 34.552, lat: 31.64 });
    expect(onRoad.road).toBeLessThan(0.5);
    const inPond = await distancesToTerrain(db, { lon: 34.5567, lat: 31.6425 });
    expect(inPond.water).toBe(0);
  });

  it('answers many points at once, in the order given', async () => {
    const points = [
      { lon: 34.5567, lat: 31.6425 },
      { lon: 34.552, lat: 31.64 },
      { lon: 34.5567, lat: 31.6425 },
    ];
    const results = await distancesToTerrainAtPoints(db, points);
    expect(results).toHaveLength(3);
    expect(results.map((r) => r.water === 0)).toEqual([true, false, true]);
    expect(results[1]?.road).toBeLessThan(0.5);
    expect(results[0]).toEqual(await distancesToTerrain(db, { lon: 34.5567, lat: 31.6425 }));
  });

  it('answers nothing for no points', async () => {
    expect(await distancesToTerrainAtPoints(db, [])).toEqual([]);
  });

  it('answers null for every layer when nothing is imported', async () => {
    await clearTerrain(db);
    const result = await distancesToTerrain(db, { lon: 34.5552, lat: 31.641 });
    expect(Object.values(result).every((value) => value === null)).toBe(true);
  });
});
