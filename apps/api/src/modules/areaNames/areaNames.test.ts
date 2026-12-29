import { Mission, MissionPolygon, MissionPolygonList } from '@trace/schemas';
import type { Polygon } from 'geojson';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../../testing';
import { clearTerrain, insertTerrainFixture } from '../terrain/fixtures';
import type { AreaNameChooser } from './areaNames.choose';

const box = (west: number, south: number, east: number, north: number): Polygon => ({
  type: 'Polygon',
  coordinates: [
    [
      [west, south],
      [east, south],
      [east, north],
      [west, north],
      [west, south],
    ],
  ],
});
const AT_THE_VILLAGE = box(34.55, 31.638, 34.558, 31.642);
const FAR_EAST = box(34.62, 31.638, 34.628, 31.642);

describe('automatic area names', () => {
  let ctx: TestContext;
  let inject: ReturnType<typeof injectAs>;
  let missionId: string;
  const chooser = vi.fn<AreaNameChooser>();

  beforeAll(async () => {
    ctx = await createTestApp({}, { areaNameChooser: chooser });
  });
  afterAll(async () => {
    await clearTerrain(ctx.db);
    await ctx.close();
  });

  beforeEach(async () => {
    await resetDb(ctx.db);
    await clearTerrain(ctx.db);
    await insertTerrainFixture(ctx.db, [
      { feature: 'place', osmId: 1, kind: 'village', name: 'סולם', wkt: 'POINT(34.554 31.64)' },
      { feature: 'road', osmId: 2, kind: 'primary', name: 'כביש 65', wkt: 'LINESTRING(34.549 31.64, 34.559 31.64)' },
    ]);
    chooser.mockReset().mockImplementation(async (areas) => areas.map(() => 0));
    inject = injectAs(ctx, await signInCommander(ctx));
    const res = await inject({
      method: 'POST',
      url: '/api/missions',
      payload: {
        name: 'מסע',
        rallyPoint: { type: 'Point', coordinates: [34.554, 31.64] },
        lkp: { position: { type: 'Point', coordinates: [34.6, 31.64] }, observedAt: '2026-10-03T13:05:00+03:00' },
      },
    });
    missionId = Mission.parse(res.json()).id;
  });

  const post = async (payload: object, path = '') =>
    (await inject({ method: 'POST', url: `/api/missions/${missionId}/polygons${path}`, payload })).json();

  it('names a drawn area by its number and the place inside it', async () => {
    expect(MissionPolygon.parse(await post({ geometry: AT_THE_VILLAGE })).name).toBe('1 · סולם');
  });

  it('takes the candidate the chooser picks, and counts on', async () => {
    await post({ geometry: AT_THE_VILLAGE });
    chooser.mockImplementation(async () => [1]);
    expect(MissionPolygon.parse(await post({ geometry: AT_THE_VILLAGE })).name).toBe('2 · לאורך כביש 65');
  });

  it('says where an area with nothing around lies from the last known point', async () => {
    const { name } = MissionPolygon.parse(await post({ geometry: FAR_EAST }));
    expect(name).toBe('1 · 2.3 ק״מ מזרחית לנקודה האחרונה');
  });

  it('keeps a name that was given, and uses a proposed place without looking again', async () => {
    const created = MissionPolygonList.parse(
      await post(
        {
          polygons: [
            { geometry: AT_THE_VILLAGE, name: 'ואדי' },
            { geometry: AT_THE_VILLAGE, place: 'צפון סולם' },
          ],
        },
        '/batch',
      ),
    );
    expect(created.map((p) => p.name)).toEqual(['ואדי', '2 · צפון סולם']);
    expect(chooser).not.toHaveBeenCalled();
  });

  it('keeps the number alone when naming fails', async () => {
    chooser.mockRejectedValue(new Error('down'));
    expect(MissionPolygon.parse(await post({ geometry: AT_THE_VILLAGE })).name).toBe('פוליגון 1');
  });
});
