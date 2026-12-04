import { ApiError, Mission, Sos, SosList } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { missions } from '../../db/schema';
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

const location = {
  position: { type: 'Point', coordinates: [35.13, 31.778] },
  recordedAt: '2026-10-03T14:22:00+03:00',
  accuracy: 12,
};

describe('Active SOS across the commander’s missions (UC-C14)', () => {
  let ctx: TestContext;
  let commanderUser: TestUser;
  let commander: ReturnType<typeof injectAs>;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());
  beforeEach(async () => {
    await resetDb(ctx.db);
    commanderUser = await signInCommander(ctx);
    commander = injectAs(ctx, commanderUser);
  });

  async function createMission(as: ReturnType<typeof injectAs>, name: string) {
    const res = await as({
      method: 'POST',
      url: '/api/missions',
      payload: {
        name,
        rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
        lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T13:05:00+03:00' },
      },
    });
    return Mission.parse(res.json());
  }
  async function activateIn(missionId: string, callsign: number) {
    const searcher = await signInSearcher(ctx, { name: `מחפש ${callsign}` });
    await addParticipant(ctx.db, { missionId, callsign, searcherId: searcher.searcherId });
    const res = await injectAs(
      ctx,
      searcher,
    )({ method: 'POST', url: `/api/missions/${missionId}/sos`, payload: { location } });
    return Sos.parse(res.json());
  }
  const activeOf = async (user: TestUser = commanderUser) =>
    SosList.parse((await injectAs(ctx, user)({ method: 'GET', url: '/api/sos/active' })).json());

  it('lists the active SOS of every mission of the commander, newest first', async () => {
    const first = await createMission(commander, 'ראשון');
    const second = await createMission(commander, 'שני');
    const older = await activateIn(first.id, 1);
    const newer = await activateIn(second.id, 2);

    expect((await activeOf()).map((s) => s.id)).toEqual([newer.id, older.id]);
  });

  it('leaves out closed SOS', async () => {
    const mission = await createMission(commander, 'מסע');
    const closed = await activateIn(mission.id, 1);
    const open = await activateIn(mission.id, 2);
    await commander({ method: 'POST', url: `/api/missions/${mission.id}/sos/${closed.id}/close` });

    expect((await activeOf()).map((s) => s.id)).toEqual([open.id]);
  });

  it('still lists an SOS that was open when its mission ended, so it can be closed', async () => {
    const mission = await createMission(commander, 'מסע');
    const sos = await activateIn(mission.id, 1);
    await ctx.db.update(missions).set({ status: 'ended_stopped' }).where(eq(missions.id, mission.id));

    expect((await activeOf()).map((s) => s.id)).toEqual([sos.id]);
  });

  it('shows a commander only their own missions', async () => {
    const other = await signInCommander(ctx);
    const mine = await createMission(commander, 'שלי');
    const theirs = await createMission(injectAs(ctx, other), 'שלהם');
    const own = await activateIn(mine.id, 1);
    const foreign = await activateIn(theirs.id, 2);

    expect((await activeOf()).map((s) => s.id)).toEqual([own.id]);
    expect((await activeOf(other)).map((s) => s.id)).toEqual([foreign.id]);
  });

  it('is empty when nothing is active', async () => {
    await createMission(commander, 'מסע');
    expect(await activeOf()).toEqual([]);
  });

  it('answers 401 without a session and 403 to a searcher', async () => {
    const anonymous = await ctx.app.inject({ method: 'GET', url: '/api/sos/active' });
    expect(anonymous.statusCode).toBe(401);
    const searcher = await signInSearcher(ctx);
    const res = await injectAs(ctx, searcher)({ method: 'GET', url: '/api/sos/active' });
    expect(res.statusCode).toBe(403);
    expect(ApiError.parse(res.json()).error.code).toBe('FORBIDDEN');
  });
});
