import { Mission, ParticipantList } from '@trace/schemas';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  addParticipant,
  createTestApp,
  injectAs,
  resetDb,
  signInCommander,
  signInSearcher,
  type TestContext,
} from '../../testing';

describe("a searcher's GPS state (decision 42)", () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;
  let mission: Mission;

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
    mission = Mission.parse(res.json());
  });
  afterAll(() => ctx.close());

  it('records a lost GPS for the commander, and clears it when GPS or a fix comes back (decision 42)', async () => {
    const user = await signInSearcher(ctx);
    const id = await addParticipant(ctx.db, { missionId: mission.id, callsign: 4, searcherId: user.searcherId });
    const gps = (available: boolean) =>
      injectAs(
        ctx,
        user,
      )({ method: 'PUT', url: `/api/missions/${mission.id}/participation/gps`, payload: { available } });
    const since = async () =>
      ParticipantList.parse(
        (await commander({ method: 'GET', url: `/api/missions/${mission.id}/participants` })).json(),
      ).find((p) => p.id === id)?.gpsUnavailableSince;

    expect((await gps(false)).statusCode).toBe(204);
    const lost = await since();
    expect(lost).not.toBeNull();
    await gps(false);
    expect(await since()).toBe(lost);
    await gps(true);
    expect(await since()).toBeNull();

    await gps(false);
    const upload = (recordedAt: string) =>
      injectAs(
        ctx,
        user,
      )({
        method: 'POST',
        url: `/api/missions/${mission.id}/track-points`,
        payload: { points: [{ position: [35.125, 31.775], recordedAt, context: 'safety' }] },
      });
    // A batch recorded before the loss and delivered after it does not clear it.
    await upload(new Date(Date.now() - 60_000).toISOString());
    expect(await since()).not.toBeNull();
    await upload(new Date(Date.now() + 1000).toISOString());
    expect(await since()).toBeNull();
    expect(
      (
        await commander({
          method: 'PUT',
          url: `/api/missions/${mission.id}/participation/gps`,
          payload: { available: false },
        })
      ).statusCode,
    ).toBe(403);
  });

  it('refuses a GPS report once the searcher finished, as it refuses a battery report', async () => {
    const user = await signInSearcher(ctx);
    const id = await addParticipant(ctx.db, { missionId: mission.id, callsign: 4, searcherId: user.searcherId });
    await commander({ method: 'POST', url: `/api/missions/${mission.id}/participants/${id}/end` });
    const res = await injectAs(
      ctx,
      user,
    )({ method: 'PUT', url: `/api/missions/${mission.id}/participation/gps`, payload: { available: false } });
    expect(res.statusCode).toBe(409);
    const list = await commander({ method: 'GET', url: `/api/missions/${mission.id}/participants` });
    expect(ParticipantList.parse(list.json()).find((p) => p.id === id)?.gpsUnavailableSince).toBeNull();
  });
});
