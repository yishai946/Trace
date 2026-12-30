import { Mission, MissionPolygon, MoveOrderList, OwnMessageList, RequestMovesResponse } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { missions, participations, sosAlerts } from '../../db/schema';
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

describe('moving searchers with their confirmation (decision 140)', () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;
  let searcher: ReturnType<typeof injectAs>;
  let missionId: string;
  let from: string;
  let to: string;
  let mover: string;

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
    from = await addPolygon('A');
    to = await addPolygon('B');
    const signedIn = await signInSearcher(ctx);
    searcher = injectAs(ctx, signedIn);
    mover = await addParticipant(ctx.db, { missionId, callsign: 3, searcherId: signedIn.searcherId });
    await assign(mover, from);
    // Seen just now, so they count as online without an open connection.
    await ctx.db.update(participations).set({ batteryMeasuredAt: new Date() }).where(eq(participations.id, mover));
  });
  afterAll(() => ctx.close());

  const addPolygon = async (name: string) => {
    const url = `/api/missions/${missionId}/polygons`;
    const res = await commander({ method: 'POST', url, payload: { name, geometry: square } });
    return MissionPolygon.parse(res.json()).id;
  };
  const assign = (id: string, polygonId: string) =>
    commander({
      method: 'PUT',
      url: `/api/missions/${missionId}/participants/${id}/assignment`,
      payload: { polygonId },
    });
  const request = (moves: { participantId: string; polygonId: string | null }[]) =>
    commander({ method: 'POST', url: `/api/missions/${missionId}/moves`, payload: { moves } });
  const moveTo = async (polygonId: string | null) =>
    RequestMovesResponse.parse((await request([{ participantId: mover, polygonId }])).json()).results[0];
  const pending = async () =>
    MoveOrderList.parse((await commander({ method: 'GET', url: `/api/missions/${missionId}/moves` })).json()).moves;
  const inbox = async () => {
    const res = await searcher({ method: 'GET', url: `/api/missions/${missionId}/participation/messages` });
    return OwnMessageList.parse(res.json());
  };
  const confirm = async (index = 0) => {
    const message = [...(await inbox())].sort((a, b) => a.sentAt.localeCompare(b.sentAt))[index];
    return searcher({
      method: 'PUT',
      url: `/api/missions/${missionId}/participation/messages/${message?.id}/receipt`,
      payload: { receipt: 'acknowledged' },
    });
  };
  const where = async (id = mover) => {
    const [row] = await ctx.db.select().from(participations).where(eq(participations.id, id));
    return row;
  };

  it('keeps the searcher in their area until they confirm, then moves them', async () => {
    expect(await moveTo(to)).toMatchObject({ outcome: 'pending' });
    expect(await where()).toMatchObject({ polygonId: from });
    expect(await pending()).toMatchObject([{ participantId: mover, fromPolygonId: from, toPolygonId: to }]);
    expect((await inbox())[0]).toMatchObject({ urgency: 'critical' });

    expect((await confirm()).statusCode).toBe(200);
    expect(await where()).toMatchObject({ polygonId: to, taskStatus: 'ready' });
    expect(await pending()).toEqual([]);
  });

  it('sends a searcher back to the rally point once they confirm', async () => {
    await moveTo(null);
    await confirm();
    expect(await where()).toMatchObject({ status: 'available', polygonId: null });
  });

  it('assigns a searcher without an area at once, in the same list as a move', async () => {
    const waiting = await addParticipant(ctx.db, { missionId, callsign: 4 });
    const res = await request([
      { participantId: waiting, polygonId: to },
      { participantId: mover, polygonId: from },
    ]);
    const { results } = RequestMovesResponse.parse(res.json());
    expect(results.find((r) => r.participantId === waiting)).toMatchObject({ outcome: 'applied' });
    expect(results.find((r) => r.participantId === mover)).toMatchObject({ outcome: 'unchanged' });
    expect(await where(waiting)).toMatchObject({ polygonId: to });
  });

  it('does nothing for the whole list when one line is refused', async () => {
    const waiting = await addParticipant(ctx.db, { missionId, callsign: 4 });
    await ctx.db.insert(sosAlerts).values({ missionId, participationId: mover, id: crypto.randomUUID() });
    const res = await request([
      { participantId: waiting, polygonId: to },
      { participantId: mover, polygonId: to },
    ]);
    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: 'SOS_ACTIVE' } });
    expect(await where(waiting)).toMatchObject({ polygonId: null });
    expect(await pending()).toEqual([]);
  });

  it('refuses a searcher who is offline', async () => {
    await ctx.db
      .update(participations)
      .set({ batteryMeasuredAt: new Date(0), taskStatus: 'searching' })
      .where(eq(participations.id, mover));
    const res = await request([{ participantId: mover, polygonId: to }]);
    expect(res.json()).toMatchObject({ error: { code: 'SEARCHER_OFFLINE' } });
  });

  it('does not move after the commander takes the order back, and tells the searcher', async () => {
    const result = await moveTo(to);
    const res = await commander({ method: 'DELETE', url: `/api/missions/${missionId}/moves/${result?.moveId}` });
    expect(res.statusCode).toBe(204);
    expect(await inbox()).toHaveLength(2);
    // The message that asked to move no longer waits; only the one that says it was cancelled does.
    expect((await inbox()).filter((m) => m.requiresAcknowledgement)).toHaveLength(1);
    await confirm();
    expect(await where()).toMatchObject({ polygonId: from });
  });

  it('keeps a move that can no longer be done as failed', async () => {
    await moveTo(to);
    await commander({ method: 'DELETE', url: `/api/missions/${missionId}/polygons/${to}` });
    expect((await confirm()).statusCode).toBe(200);
    expect(await where()).toMatchObject({ polygonId: from });
    expect(await pending()).toMatchObject([{ status: 'failed', failure: 'POLYGON_NOT_FOUND' }]);
    expect((await inbox())[0]).toMatchObject({ urgency: 'important' });
  });

  it('is cancelled by a direct assignment', async () => {
    const third = await addPolygon('C');
    await moveTo(to);
    await assign(mover, third);
    expect(await pending()).toEqual([]);
    await confirm();
    expect(await where()).toMatchObject({ polygonId: third });
  });

  it('asks only for the newest move', async () => {
    await moveTo(to);
    await moveTo(null);
    expect((await inbox()).filter((m) => m.requiresAcknowledgement)).toHaveLength(1);
    expect(await pending()).toMatchObject([{ toPolygonId: null }]);
  });

  it('refuses a Completed area, and does not revive one completed while waiting', async () => {
    await moveTo(to);
    const status = `/api/missions/${missionId}/polygons/${to}/status`;
    await commander({ method: 'PUT', url: status, payload: { status: 'completed' } });
    await confirm();
    expect(await pending()).toMatchObject([{ status: 'failed', failure: 'INVALID_STATUS_CHANGE' }]);
    expect((await request([{ participantId: mover, polygonId: to }])).statusCode).toBe(409);
  });

  it('cannot be taken back in an ended mission', async () => {
    const result = await moveTo(to);
    await ctx.db.update(missions).set({ status: 'ended_stopped' }).where(eq(missions.id, missionId));
    const res = await commander({ method: 'DELETE', url: `/api/missions/${missionId}/moves/${result?.moveId}` });
    expect(res.statusCode).toBe(409);
  });
});
