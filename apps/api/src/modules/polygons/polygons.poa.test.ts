import { Mission, MissionPolygon, MissionPolygonList } from '@trace/schemas';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';

const [lng = 0, lat = 0] = lkp.position.coordinates;
/** A square of about `half` degrees around the last known point, moved east by `east`. */
const square = (half: number, east = 0) => ({
  type: 'Polygon' as const,
  coordinates: [
    [
      [lng + east - half, lat - half],
      [lng + east + half, lat - half],
      [lng + east + half, lat + half],
      [lng + east - half, lat + half],
      [lng + east - half, lat - half],
    ],
  ],
});

describe('the probability an area held when it was drawn', { timeout: 30_000 }, () => {
  let ctx: TestContext;
  let missionId: string;
  let inject: ReturnType<typeof injectAs>;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());
  beforeEach(async () => {
    await resetDb(ctx.db);
    inject = injectAs(ctx, await signInCommander(ctx));
    const created = await inject({
      method: 'POST',
      url: '/api/missions',
      payload: { name: 'מסע', missingPerson: { name: 'נועם' }, rallyPoint, lkp },
    });
    missionId = Mission.parse(created.json()).id;
  });

  const withMap = () =>
    inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/details`,
      payload: {
        name: 'מסע',
        missingPerson: { name: 'נועם', profile: { lpbCategory: 'hiker', terrainType: 'temperate-mountain' } },
      },
    });
  const url = () => `/api/missions/${missionId}/polygons`;
  const draw = async (geometry: object) =>
    MissionPolygon.parse((await inject({ method: 'POST', url: url(), payload: { geometry } })).json());

  it('is empty while there is no probability map', async () => {
    expect((await draw(square(0.01))).poaAtCreation).toBeNull();
  });

  it('is kept with areas saved together', async () => {
    await withMap();
    const res = await inject({
      method: 'POST',
      url: `${url()}/batch`,
      payload: { polygons: [{ geometry: square(0.01) }] },
    });
    expect(MissionPolygonList.parse(res.json())[0]?.poaAtCreation).toBeGreaterThan(0);
  });

  it('is kept with the area, and measured again when its boundary is redrawn', async () => {
    await withMap();
    const area = await draw(square(0.01));
    expect(area.poaAtCreation).toBeGreaterThan(0);
    const res = await inject({
      method: 'PATCH',
      url: `${url()}/${area.id}`,
      payload: { geometry: square(0.001, 0.02) },
    });
    expect(MissionPolygon.parse(res.json()).poaAtCreation).toBeLessThan(area.poaAtCreation ?? 0);
  });
});
