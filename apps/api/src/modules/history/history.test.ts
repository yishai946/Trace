import { ActivitySummary, ApiError, OwnActivity } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { missions, participations, reports, sightings } from '../../db/schema';
import {
  addParticipant,
  createTestApp,
  injectAs,
  resetDb,
  signInCommander,
  signInSearcher,
  type TestContext,
  type TestUser,
} from '../../testing';

const ID_1 = '0190a3b2-7c4e-7a10-8a5e-3f2d1c0b9a01';
const ID_2 = '0190a3b2-7c4e-7a10-8a5e-3f2d1c0b9a02';
const errorCode = (res: { json: () => unknown }) => ApiError.parse(res.json()).error.code;

describe('GET /missions/:id/my-activity', () => {
  let ctx: TestContext;
  let commander: TestUser;
  let me: TestUser & { searcherId: string };
  let other: TestUser & { searcherId: string };
  let missionId: string;
  let polygonId: string;

  const get = (as: TestUser, id = missionId) =>
    injectAs(ctx, as)({ method: 'GET', url: `/api/missions/${id}/my-activity` });
  const end = () => ctx.db.update(missions).set({ status: 'ended_stopped', endedAt: new Date() });
  const addReport = (id: string, by: TestUser, text: string) =>
    ctx.db.insert(reports).values({
      id,
      missionId,
      reportedBy: by.userId,
      type: 'hazard',
      text,
      position: { type: 'Point', coordinates: [35.1, 31.7] },
      reportedAt: new Date('2026-10-03T10:00:00Z'),
    });
  const addSighting = (by: TestUser, description: string) =>
    ctx.db.insert(sightings).values({
      missionId,
      reportedBy: by.userId,
      source: 'self',
      position: { type: 'Point', coordinates: [35.1, 31.7] },
      observedAt: new Date('2026-10-03T10:00:00Z'),
      description,
    });

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.db);
    commander = await signInCommander(ctx);
    const inject = injectAs(ctx, commander);
    const created = await inject({
      method: 'POST',
      url: '/api/missions',
      payload: {
        name: 'מסע',
        rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
        lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T13:05:00+03:00' },
      },
    });
    missionId = created.json().id;
    const area = [
      [35.122, 31.77],
      [35.136, 31.77],
      [35.136, 31.781],
      [35.122, 31.781],
      [35.122, 31.77],
    ];
    const poly = await inject({
      method: 'POST',
      url: `/api/missions/${missionId}/polygons`,
      payload: { name: 'A', geometry: { type: 'Polygon', coordinates: [area] } },
    });
    polygonId = poly.json().id;
    me = await signInSearcher(ctx);
    other = await signInSearcher(ctx);
    await addParticipant(ctx.db, { missionId, callsign: 4, searcherId: me.searcherId, polygonId });
    await addParticipant(ctx.db, { missionId, callsign: 5, searcherId: other.searcherId, polygonId });
  });
  afterAll(() => ctx.close());

  it('returns only my own participation, reports and sightings, not another searcher’s', async () => {
    await addReport(ID_1, me, 'שלי');
    await addReport(ID_2, other, 'של אחר');
    await addSighting(other, 'של אחר');
    await addSighting(me, 'שלי');
    await end();

    const res = await get(me);
    expect(res.statusCode).toBe(200);
    const activity = OwnActivity.parse(res.json());
    expect(activity).toMatchObject({ callsign: 4, status: 'assigned', polygon: { id: polygonId } });
    expect(activity.reports.map((r) => r.text)).toEqual(['שלי']);
    expect(activity.sightings.map((s) => [s.description, s.number])).toEqual([['שלי', 2]]);
  });

  it('returns empty lists for a searcher who reported nothing', async () => {
    await end();
    const activity = OwnActivity.parse((await get(me)).json());
    expect(activity.reports).toEqual([]);
    expect(activity.sightings).toEqual([]);
  });

  it('has no polygon for a searcher who was never assigned', async () => {
    const lone = await signInSearcher(ctx);
    await addParticipant(ctx.db, { missionId, callsign: 9, searcherId: lone.searcherId });
    await end();
    expect(OwnActivity.parse((await get(lone)).json()).polygon).toBeNull();
  });

  const summary = (as: TestUser, id = missionId) =>
    injectAs(ctx, as)({ method: 'GET', url: `/api/missions/${id}/my-activity/summary` });
  const finish = () =>
    injectAs(ctx, me)({ method: 'POST', url: `/api/missions/${missionId}/participation/finish-activity` });

  it('sums up my activity once I finished it, while the mission is still active', async () => {
    await addReport(ID_1, me, 'שלי');
    await addReport(ID_2, other, 'של אחר');
    await addSighting(me, 'שלי');
    await addSighting(me, 'שלי שנייה');
    await addSighting(other, 'של אחר');
    await finish();

    const res = await summary(me);
    expect(res.statusCode).toBe(200);
    expect(ActivitySummary.parse(res.json())).toMatchObject({ reportCount: 1, sightingCount: 2, searchSeconds: 0 });
  });

  const task = (taskStatus: 'searching' | 'paused' | 'ready') =>
    ctx.db.update(participations).set({ taskStatus }).where(eq(participations.searcherId, me.searcherId));
  /** Moves the running search back, as if it had started that long ago. */
  const searchedFor = (minutes: number) =>
    ctx.db
      .update(participations)
      .set({ searchingSince: new Date(Date.now() - minutes * 60_000) })
      .where(eq(participations.searcherId, me.searcherId));
  const searchSeconds = async () => ActivitySummary.parse((await summary(me)).json()).searchSeconds;

  it('counts only the time I was searching: not waiting, paused or the time since I joined', async () => {
    const joinedAt = new Date(Date.now() - 600 * 60 * 60_000);
    await ctx.db.update(participations).set({ joinedAt }).where(eq(participations.searcherId, me.searcherId));
    await task('searching');
    await searchedFor(30);
    await task('paused');
    await task('searching');
    await searchedFor(15);
    await finish();

    const seconds = await searchSeconds();
    expect(seconds).toBeGreaterThanOrEqual(45 * 60);
    expect(seconds).toBeLessThan(46 * 60);
  });

  it('adds up every time I joined, without the time away', async () => {
    await task('searching');
    await searchedFor(20);
    await finish();
    const [mission] = await ctx.db.select({ joinCode: missions.joinCode }).from(missions);
    await injectAs(ctx, me)({ method: 'POST', url: `/api/join/${mission?.joinCode}` });
    expect((await summary(me)).statusCode).toBe(404);
    await task('searching');
    await searchedFor(10);
    await finish();

    const seconds = await searchSeconds();
    expect(seconds).toBeGreaterThanOrEqual(30 * 60);
    expect(seconds).toBeLessThan(31 * 60);
  });

  it('stops counting when the commander pauses the mission', async () => {
    await task('searching');
    await searchedFor(5);
    await injectAs(ctx, commander)({ method: 'POST', url: `/api/missions/${missionId}/pause` });
    const [row] = await ctx.db.select().from(participations).where(eq(participations.searcherId, me.searcherId));
    expect(row).toMatchObject({ taskStatus: 'paused', searchingSince: null });
    expect(row?.searchedSeconds).toBeGreaterThanOrEqual(5 * 60);
  });

  it('has no search time for a participation older than the count', async () => {
    await ctx.db
      .update(participations)
      .set({ searchedSeconds: null })
      .where(eq(participations.searcherId, me.searcherId));
    await task('searching');
    await finish();
    expect(await searchSeconds()).toBeNull();
  });

  it('has no summary while I am still taking part', async () => {
    const res = await summary(me);
    expect(res.statusCode).toBe(404);
    expect(errorCode(res)).toBe('NOT_FOUND');
  });

  it('keeps the summary to searchers of the mission', async () => {
    await finish();
    const outsider = await signInSearcher(ctx);
    expect((await summary(outsider)).statusCode).toBe(404);
    expect((await summary(commander)).statusCode).toBe(403);
    const anonymous = await ctx.app.inject({ method: 'GET', url: `/api/missions/${missionId}/my-activity/summary` });
    expect(anonymous.statusCode).toBe(401);
  });

  it('shows my own activity in a mission I left, while it is still active', async () => {
    await addReport(ID_1, me, 'שלי');
    await finish();

    const res = await get(me);
    expect(res.statusCode).toBe(200);
    expect(OwnActivity.parse(res.json())).toMatchObject({ status: 'ended' });
    const list = await injectAs(ctx, me)({ method: 'GET', url: '/api/missions' });
    expect(list.json()).toMatchObject([{ id: missionId, status: 'active', myParticipationStatus: 'ended' }]);
  });

  it('answers 404 while I take part in a mission that has not ended', async () => {
    const res = await get(me);
    expect(res.statusCode).toBe(404);
    expect(errorCode(res)).toBe('NOT_FOUND');
  });

  it('answers 404 for a mission the searcher never joined', async () => {
    await end();
    const outsider = await signInSearcher(ctx);
    expect((await get(outsider)).statusCode).toBe(404);
    expect((await get(me, '0190a3b2-7c4e-7a10-8a5e-3f2d1c0b9a99')).statusCode).toBe(404);
  });

  it('is for searchers only and needs sign-in', async () => {
    await end();
    expect((await get(commander)).statusCode).toBe(403);
    const anonymous = await ctx.app.inject({ method: 'GET', url: `/api/missions/${missionId}/my-activity` });
    expect(anonymous.statusCode).toBe(401);
  });
});
