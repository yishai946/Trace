import { ApiError, Mission, MissionPolygonList } from '@trace/schemas';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../../testing';

const AREA = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [35.122, 31.77],
      [35.136, 31.77],
      [35.136, 31.781],
      [35.122, 31.77],
    ],
  ],
};

describe('draw several polygons at once', () => {
  let ctx: TestContext;
  let inject: ReturnType<typeof injectAs>;
  let missionId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());

  beforeEach(async () => {
    await resetDb(ctx.db);
    inject = injectAs(ctx, await signInCommander(ctx));
    const res = await inject({
      method: 'POST',
      url: '/api/missions',
      payload: {
        name: 'מסע',
        rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
        lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T13:05:00+03:00' },
      },
    });
    missionId = Mission.parse(res.json()).id;
  });

  const url = () => `/api/missions/${missionId}/polygons`;
  const batch = (count: number, geometry: object = AREA) =>
    inject({
      method: 'POST',
      url: `${url()}/batch`,
      payload: { polygons: Array.from({ length: count }, () => ({ geometry })) },
    });

  it('saves all of them in one request, each with its own default name', async () => {
    const res = await batch(3);
    expect(res.statusCode).toBe(201);
    const created = MissionPolygonList.parse(res.json());
    expect(new Set(created.map((p) => p.name)).size).toBe(3);
    const list = MissionPolygonList.parse((await inject({ method: 'GET', url: url() })).json());
    expect(list.map((p) => p.id).sort()).toEqual(created.map((p) => p.id).sort());
  });

  it('saves none when one of them is not a valid area', async () => {
    const bowtie = {
      type: 'Polygon',
      coordinates: [
        [
          [35.12, 31.77],
          [35.13, 31.78],
          [35.13, 31.77],
          [35.12, 31.78],
          [35.12, 31.77],
        ],
      ],
    };
    const res = await inject({
      method: 'POST',
      url: `${url()}/batch`,
      payload: { polygons: [{ geometry: AREA }, { geometry: bowtie }] },
    });
    expect(res.statusCode).toBe(400);
    expect(ApiError.safeParse(res.json()).success).toBe(true);
    expect(MissionPolygonList.parse((await inject({ method: 'GET', url: url() })).json())).toEqual([]);
  });

  it('refuses an empty list', async () => {
    const res = await inject({ method: 'POST', url: `${url()}/batch`, payload: { polygons: [] } });
    expect(res.statusCode).toBe(400);
  });
});
