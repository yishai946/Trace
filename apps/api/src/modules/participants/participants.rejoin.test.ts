import { JoinedMission, Mission, ParticipantList } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { participations } from '../../db/schema';
import {
  addParticipant,
  createTestApp,
  injectAs,
  resetDb,
  signInCommander,
  signInSearcher,
  type TestContext,
} from '../../testing';

describe('rejoining after Activity Ended (decision 70)', () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(() => resetDb(ctx.db));
  afterAll(() => ctx.close());

  it('starts without the GPS loss and the battery reading of the activity that ended', async () => {
    const commander = injectAs(ctx, await signInCommander(ctx));
    const res = await commander({
      method: 'POST',
      url: '/api/missions',
      payload: {
        name: 'מסע',
        rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
        lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T13:05:00+03:00' },
      },
    });
    const mission = Mission.parse(res.json());
    const user = await signInSearcher(ctx);
    const id = await addParticipant(ctx.db, { missionId: mission.id, callsign: 1, searcherId: user.searcherId });
    const searcher = injectAs(ctx, user);
    const base = `/api/missions/${mission.id}/participation`;
    await searcher({ method: 'PUT', url: `${base}/gps`, payload: { available: false } });
    await searcher({
      method: 'PUT',
      url: `${base}/battery`,
      payload: { level: 10, measuredAt: new Date().toISOString() },
    });
    await searcher({ method: 'POST', url: `${base}/finish-activity` });

    const rejoin = await searcher({ method: 'POST', url: `/api/join/${mission.joinCode}` });
    expect(JoinedMission.parse(rejoin.json()).participation.id).toBe(id);

    const list = ParticipantList.parse(
      (await commander({ method: 'GET', url: `/api/missions/${mission.id}/participants` })).json(),
    );
    expect(list[0]).toMatchObject({ gpsUnavailableSince: null, battery: null });

    // A loss reported now is a new one, so it counts from now and is queued for escalation again.
    await searcher({ method: 'PUT', url: `${base}/gps`, payload: { available: false } });
    const [row] = await ctx.db.select().from(participations).where(eq(participations.id, id));
    expect(row?.gpsUnavailableSince).not.toBeNull();
  });
});
