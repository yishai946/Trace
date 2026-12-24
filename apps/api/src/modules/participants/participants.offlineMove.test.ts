import { ApiError, Mission } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assignments, participations } from '../../db/schema';
import { addParticipant, createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../../testing';

const square = (lng: number) => ({
  type: 'Polygon',
  coordinates: [
    [
      [lng, 31.77],
      [lng + 0.01, 31.77],
      [lng + 0.01, 31.78],
      [lng, 31.77],
    ],
  ],
});

describe('moving an offline searcher (UC-C09, decision 86)', () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;
  let missionId: string;
  let polygonA: string;
  let polygonB: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.db);
    commander = injectAs(ctx, await signInCommander(ctx));
    const res = await commander({
      method: 'POST',
      url: '/api/missions',
      payload: {
        name: 'מסע',
        rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
        lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T13:05:00+03:00' },
      },
    });
    missionId = Mission.parse(res.json()).id;
    const create = async (name: string, lng: number) => {
      const created = await commander({
        method: 'POST',
        url: `/api/missions/${missionId}/polygons`,
        payload: { name, geometry: square(lng) },
      });
      return (created.json() as { id: string }).id;
    };
    polygonA = await create('A', 35.12);
    polygonB = await create('B', 35.14);
  });
  afterAll(() => ctx.close());

  const assign = (participantId: string, polygonId: string) =>
    commander({
      method: 'PUT',
      url: `/api/missions/${missionId}/participants/${participantId}/assignment`,
      payload: { polygonId },
    });
  /** A searcher in polygon A whose last update is `minutesAgo` old, with no open connection. */
  async function assignedSearcher(minutesAgo: number, taskStatus: 'searching' | 'ready' | 'paused' | 'finished') {
    const id = await addParticipant(ctx.db, { missionId, callsign: 4 });
    await assign(id, polygonA);
    await ctx.db
      .update(participations)
      .set({ taskStatus, lastPositionAt: new Date(Date.now() - minutesAgo * 60_000) })
      .where(eq(participations.id, id));
    return id;
  }

  it('refuses the move and keeps the assignment', async () => {
    const id = await assignedSearcher(60, 'searching');
    const res = await assign(id, polygonB);

    expect(res.statusCode).toBe(409);
    expect(ApiError.parse(res.json())).toMatchObject({
      error: {
        code: 'SEARCHER_OFFLINE',
        details: { searchers: [{ participantId: id, callsign: 4, name: 'מחפש 4' }] },
      },
    });
    const rows = await ctx.db.select().from(assignments).where(eq(assignments.participationId, id));
    expect(rows).toMatchObject([{ polygonId: polygonA, endedAt: null }]);
  });

  it('moves a searcher who reported lately', async () => {
    const id = await assignedSearcher(0, 'searching');
    expect((await assign(id, polygonB)).statusCode).toBe(200);
  });

  it.each(['ready', 'paused', 'finished'] as const)(
    'moves a silent searcher who is not searching (%s): their phone sends nothing by design',
    async (taskStatus) => {
      const id = await assignedSearcher(60, taskStatus);
      expect((await assign(id, polygonB)).statusCode).toBe(200);
    },
  );

  it('still gives a waiting offline searcher a first polygon', async () => {
    const id = await addParticipant(ctx.db, { missionId, callsign: 4 });
    expect((await assign(id, polygonA)).statusCode).toBe(200);
  });

  it('accepts the polygon an offline searcher already has, changing nothing', async () => {
    const id = await assignedSearcher(60, 'searching');
    expect((await assign(id, polygonA)).statusCode).toBe(200);
  });
});
