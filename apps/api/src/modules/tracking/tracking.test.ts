import { Mission, ParticipantList, TrackPointsResult, type MissionEvent, type TrackPointInput } from '@trace/schemas';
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
  type TestUser,
} from '../../testing';

const point = (minute: number, overrides: Partial<TrackPointInput> = {}): TrackPointInput => ({
  position: [35.13 + minute / 1000, 31.78],
  recordedAt: `2026-10-03T13:${String(minute).padStart(2, '0')}:00+03:00`,
  context: 'search',
  ...overrides,
});

describe('track points (UC-S01)', () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;
  let mission: Mission;
  let user: TestUser & { searcherId: string };
  let participationId: string;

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
    user = await signInSearcher(ctx);
    participationId = await addParticipant(ctx.db, { missionId: mission.id, callsign: 4, searcherId: user.searcherId });
  });
  afterAll(() => ctx.close());

  const upload = (points: TrackPointInput[], as: TestUser = user) =>
    injectAs(ctx, as)({ method: 'POST', url: `/api/missions/${mission.id}/track-points`, payload: { points } });
  const sample = async () => {
    const [row] = await ctx.db
      .select({ sample: participations.coverageSample })
      .from(participations)
      .where(eq(participations.id, participationId));
    return row?.sample ?? null;
  };
  const lastPosition = async () =>
    ParticipantList.parse(
      (await commander({ method: 'GET', url: `/api/missions/${mission.id}/participants` })).json(),
    )[0];

  it('counts a batch without storing it and moves the last position to the newest point', async () => {
    const published: MissionEvent[] = [];
    const publish = ctx.realtime.publish.bind(ctx.realtime);
    ctx.realtime.publish = (event) => {
      published.push(event);
      publish(event);
    };
    const res = await upload([point(2), point(1, { context: 'safety' }), point(3, { accuracy: 8 })]);
    ctx.realtime.publish = publish;

    expect(res.statusCode).toBe(200);
    expect(TrackPointsResult.parse(res.json())).toEqual({ stored: 3, duplicates: 0 });
    // Only the newest Searching fix is kept, to continue the walk in the next batch (decision 103).
    expect(await sample()).toMatchObject({ position: [35.133, 31.78], accuracy: 8, context: 'search' });
    expect(await lastPosition()).toMatchObject({
      position: [35.133, 31.78],
      positionAt: new Date('2026-10-03T13:03:00+03:00').toISOString(),
    });
    expect(published).toMatchObject([
      {
        type: 'participant.moved',
        participantId: participationId,
        searcherId: user.searcherId,
        position: [35.133, 31.78],
      },
    ]);
    expect(published.map((e) => e.type)).not.toContain('participant.tracked');
  });

  it('accepts the same batch again, as the phone sends it after a lost connection', async () => {
    await upload([point(1), point(2)]);
    const again = await upload([point(1), point(2), point(3)]);

    expect(TrackPointsResult.parse(again.json())).toEqual({ stored: 3, duplicates: 0 });
    expect((await lastPosition())?.position).toEqual([35.133, 31.78]);
  });

  it('keeps a newer last position when an older offline batch arrives later', async () => {
    await upload([point(10)]);
    await upload([point(1), point(2)]);

    expect((await lastPosition())?.position).toEqual([35.14, 31.78]);
    expect(await sample()).toMatchObject({ position: [35.14, 31.78] });
  });

  it('takes a point dated in the future, but does not let it move the last position', async () => {
    await upload([point(1)]);
    const future = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
    expect((await upload([{ ...point(5), recordedAt: future }])).statusCode).toBe(200);

    expect((await lastPosition())?.position).toEqual([35.131, 31.78]);
  });

  it('refuses points once the activity ended', async () => {
    const ended = await signInSearcher(ctx);
    await addParticipant(ctx.db, { missionId: mission.id, callsign: 5, searcherId: ended.searcherId, status: 'ended' });
    const res = await upload([point(1)], ended);

    expect(res.statusCode).toBe(409);
    expect(res.json()).toMatchObject({ error: { code: 'PARTICIPATION_ENDED' } });
  });

  it('refuses a searcher outside the mission and the commander', async () => {
    const outsider = await signInSearcher(ctx);
    expect((await upload([point(1)], outsider)).statusCode).toBe(404);
    const res = await commander({
      method: 'POST',
      url: `/api/missions/${mission.id}/track-points`,
      payload: { points: [point(1)] },
    });
    expect(res.statusCode).toBe(403);
    expect(await sample()).toBeNull();
  });

  it('rejects an invalid point', async () => {
    const res = await upload([{ ...point(1), position: [200, 31.78] }]);
    expect(res.statusCode).toBe(400);
  });
});
