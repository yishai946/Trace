import { ApiError, DeletePolygonsResponse, Mission, MissionPolygon, MissionPolygonList } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { missions, timelineEvents } from '../../db/schema';
import { addParticipant, createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../../testing';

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

describe('delete several polygons', () => {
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
  const create = async () =>
    MissionPolygon.parse((await inject({ method: 'POST', url: url(), payload: { geometry: AREA } })).json());
  const remove = (polygonIds: string[]) => inject({ method: 'POST', url: `${url()}/delete`, payload: { polygonIds } });
  const listed = async () =>
    MissionPolygonList.parse((await inject({ method: 'GET', url: url() })).json()).map((p) => p.id);

  it('removes the chosen polygons and records each one, keeping those with active searchers', async () => {
    const [a, b, busy, other] = [await create(), await create(), await create(), await create()];
    await addParticipant(ctx.db, { missionId, callsign: 4, polygonId: busy.id });

    const res = await remove([a.id, b.id, busy.id]);

    expect(res.statusCode).toBe(200);
    expect(DeletePolygonsResponse.parse(res.json())).toEqual({ deletedIds: [a.id, b.id], keptIds: [busy.id] });
    expect(await listed()).toEqual([busy.id, other.id]);
    const events = await ctx.db.select().from(timelineEvents).where(eq(timelineEvents.type, 'polygon.deleted'));
    expect(events.map((event) => event.subject)).toEqual([
      expect.objectContaining({ kind: 'polygon', id: a.id, label: a.name }),
      expect.objectContaining({ kind: 'polygon', id: b.id, label: b.name }),
    ]);
  });

  it('skips a polygon that is already gone', async () => {
    const a = await create();
    await remove([a.id]);
    expect(DeletePolygonsResponse.parse((await remove([a.id])).json())).toEqual({ deletedIds: [], keptIds: [] });
  });

  it('rejects an empty list', async () => {
    expect((await remove([])).statusCode).toBe(400);
  });

  it('is blocked once the mission has ended', async () => {
    const a = await create();
    await ctx.db.update(missions).set({ status: 'ended_stopped' }).where(eq(missions.id, missionId));
    const res = await remove([a.id]);
    expect(res.statusCode).toBe(409);
    expect(ApiError.parse(res.json()).error.code).toBe('MISSION_NOT_ACTIVE');
  });
});
