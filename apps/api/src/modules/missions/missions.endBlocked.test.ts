import { ApiError, Mission } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sosAlerts } from '../../db/schema';
import {
  addParticipant,
  createTestApp,
  injectAs,
  resetDb,
  signInCommander,
  type TestContext,
  type TestUser,
} from '../../testing';
import { lkp, rallyPoint } from './fixtures';

const located = {
  position: { type: 'Point', coordinates: [35.131, 31.775] },
  locatedAt: '2026-10-03T16:40:00+03:00',
};
const stop = { reason: 'weather' };

/** A mission cannot end while a searcher is still in the field (#391, UC-C16, UC-C17). */
describe('ending a mission is blocked while searchers are in the field', () => {
  let ctx: TestContext;
  let commander: TestUser;
  let inject: ReturnType<typeof injectAs>;
  let missionId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.db);
    commander = await signInCommander(ctx);
    inject = injectAs(ctx, commander);
    missionId = Mission.parse(
      (await inject({ method: 'POST', url: '/api/missions', payload: { name: 'מסע', rallyPoint, lkp } })).json(),
    ).id;
  });
  afterAll(() => ctx.close());

  const end = (path: 'end-located' | 'stop') =>
    inject({
      method: 'POST',
      url: `/api/missions/${missionId}/${path}`,
      payload: path === 'stop' ? stop : located,
    });
  const status = async () =>
    Mission.parse((await inject({ method: 'GET', url: `/api/missions/${missionId}` })).json()).status;

  it.each(['end-located', 'stop'] as const)('refuses %s and names who is still in the field', async (path) => {
    await addParticipant(ctx.db, { missionId, callsign: 4, taskStatus: 'searching' });
    await addParticipant(ctx.db, { missionId, callsign: 7, status: 'ended' });
    const res = await end(path);
    expect(res.statusCode).toBe(409);
    const body = ApiError.parse(res.json());
    expect(body.error.code).toBe('SEARCHERS_IN_FIELD');
    expect(body.error.details).toEqual({ searchers: [{ callsign: 4, name: 'מחפש 4' }] });
    expect(await status()).toBe('active');
  });

  it('counts a searcher who is not assigned yet', async () => {
    await addParticipant(ctx.db, { missionId, callsign: 2 });
    expect((await end('stop')).statusCode).toBe(409);
  });

  it.each(['end-located', 'stop'] as const)('allows %s once everyone ended their activity', async (path) => {
    await addParticipant(ctx.db, { missionId, callsign: 4, status: 'ended' });
    expect((await end(path)).statusCode).toBe(200);
    expect(await status()).toBe(path === 'stop' ? 'ended_stopped' : 'ended_located');
  });

  it.each(['end-located', 'stop'] as const)(
    'refuses %s while the SOS of a searcher who already left is active, until it is closed (#800)',
    async (path) => {
      const participationId = await addParticipant(ctx.db, { missionId, callsign: 4, status: 'ended' });
      await ctx.db.insert(sosAlerts).values({ missionId, participationId });
      const res = await end(path);
      expect(res.statusCode).toBe(409);
      expect(ApiError.parse(res.json()).error).toMatchObject({
        code: 'SOS_ACTIVE',
        details: { searchers: [{ callsign: 4, name: 'מחפש 4' }] },
      });
      expect(await status()).toBe('active');

      await ctx.db
        .update(sosAlerts)
        .set({ status: 'closed', closedAt: new Date(), closedBy: commander.userId })
        .where(eq(sosAlerts.participationId, participationId));
      expect((await end(path)).statusCode).toBe(200);
    },
  );

  it('allows the end when nobody joined', async () => {
    expect((await end('stop')).statusCode).toBe(200);
  });
});
