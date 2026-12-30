import { Mission, MissionPolygon, MissionPolygonList, Participant, TimelineEventList } from '@trace/schemas';
import { and, eq, isNull } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assignments, sosAlerts } from '../../db/schema';
import {
  addParticipant,
  createTestApp,
  injectAs,
  resetDb,
  signInCommander,
  signInSearcher,
  type TestContext,
} from '../../testing';

const square = {
  type: 'Polygon',
  coordinates: [
    [
      [35.13, 31.77],
      [35.14, 31.77],
      [35.14, 31.78],
      [35.13, 31.77],
    ],
  ],
};

describe('taking a searcher off their polygon (decision 136)', () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;
  let missionId: string;
  let polygonId: string;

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
    const polygon = await commander({
      method: 'POST',
      url: `/api/missions/${missionId}/polygons`,
      payload: { name: 'A', geometry: square },
    });
    polygonId = MissionPolygon.parse(polygon.json()).id;
  });
  afterAll(() => ctx.close());

  const url = (participantId: string, action: string) =>
    `/api/missions/${missionId}/participants/${participantId}/${action}`;
  const assigned = async (taskStatus?: 'ready' | 'searching') => {
    const id = await addParticipant(ctx.db, { missionId, callsign: 3, taskStatus });
    await commander({ method: 'PUT', url: url(id, 'assignment'), payload: { polygonId } });
    return id;
  };
  const unassign = (id: string) => commander({ method: 'DELETE', url: url(id, 'assignment') });

  it('leaves them waiting, keeps the history and lets the polygon be deleted', async () => {
    const id = await assigned();
    const res = await unassign(id);

    expect(res.statusCode).toBe(200);
    expect(Participant.parse(res.json())).toMatchObject({ status: 'available', polygonId: null, taskStatus: null });
    const open = await ctx.db
      .select()
      .from(assignments)
      .where(and(eq(assignments.participationId, id), isNull(assignments.endedAt)));
    expect(open).toEqual([]);
    const timeline = TimelineEventList.parse(
      (await commander({ method: 'GET', url: `/api/missions/${missionId}/timeline` })).json(),
    );
    expect(timeline.map((event) => event.type)).toContain('participant.unassigned');
    const polygons = MissionPolygonList.parse(
      (await commander({ method: 'GET', url: `/api/missions/${missionId}/polygons` })).json(),
    );
    expect(polygons[0]?.activeSearchers).toBe(0);
    const deleted = await commander({ method: 'DELETE', url: `/api/missions/${missionId}/polygons/${polygonId}` });
    expect(deleted.statusCode).toBe(204);
  });

  it('changes nothing for a searcher without a polygon', async () => {
    const id = await addParticipant(ctx.db, { missionId, callsign: 3 });
    const res = await unassign(id);
    expect(Participant.parse(res.json()).status).toBe('available');
  });

  it('refuses a searcher who is offline in the middle of a search (decision 86)', async () => {
    const id = await addParticipant(ctx.db, { missionId, callsign: 3, polygonId, taskStatus: 'searching' });
    const res = await unassign(id);
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: 'SEARCHER_OFFLINE' } });
  });

  it('refuses a searcher whose activity ended', async () => {
    const id = await addParticipant(ctx.db, { missionId, callsign: 3, status: 'ended' });
    expect((await unassign(id)).json()).toMatchObject({ error: { code: 'PARTICIPATION_ENDED' } });
  });

  it('tells the searcher with a push, also when removed from the mission', async () => {
    const searcher = await signInSearcher(ctx);
    const id = await addParticipant(ctx.db, { missionId, callsign: 3, searcherId: searcher.searcherId });
    await ctx.app.inject({
      method: 'PUT',
      url: '/api/push-token',
      headers: searcher.headers,
      payload: { token: 'ExponentPushToken[removed]' },
    });
    await commander({ method: 'PUT', url: url(id, 'assignment'), payload: { polygonId } });
    ctx.pushSender.sent.length = 0;

    await unassign(id);
    await expect.poll(() => ctx.pushSender.sent.map((push) => push.message.title)).toEqual(['השיבוץ שלך בוטל']);
    await commander({ method: 'POST', url: url(id, 'end') });
    await expect.poll(() => ctx.pushSender.sent.at(-1)?.message.title).toBe('הפעילות שלך הסתיימה');
  });

  it('keeps a searcher with an active SOS on the polygon and in the mission', async () => {
    const id = await assigned();
    await ctx.db.insert(sosAlerts).values({ missionId, participationId: id, polygonId });

    const res = await commander({ method: 'POST', url: url(id, 'end') });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: 'SOS_ACTIVE' } });
    expect((await unassign(id)).json()).toMatchObject({ error: { code: 'SOS_ACTIVE' } });
  });
});
