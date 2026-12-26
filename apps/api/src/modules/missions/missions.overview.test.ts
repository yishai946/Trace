import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import { MissionOverviewList } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { polygons } from '../../db/schema';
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
import { createMission } from './missions.service';

const rallyPoint = { type: 'Point' as const, coordinates: [35.1335, 31.7835] as [number, number] };
const lkp = {
  position: { ...rallyPoint, coordinates: [35.137, 31.769] as [number, number] },
  observedAt: '2026-10-03T13:05:00+03:00',
};

const square = (west: number, size: number) => ({
  type: 'Polygon' as const,
  coordinates: [
    [
      [west, 31.7],
      [west + size, 31.7],
      [west + size, 31.7 + size],
      [west, 31.7 + size],
      [west, 31.7],
    ],
  ],
});

describe('GET /api/missions/overview', () => {
  let ctx: TestContext;
  let commander: TestUser;
  let inject: ReturnType<typeof injectAs>;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.db);
    commander = await signInCommander(ctx);
    inject = injectAs(ctx, commander);
  });
  afterAll(() => ctx.close());

  const newMission = async (name: string) =>
    (
      await createMission(ctx.db, {
        name,
        rallyPoint,
        lkp,
        commanderId: commander.userId,
        missingPerson: {
          name: null,
          age: null,
          disappearedAt: null,
          description: null,
          additionalInfo: null,
          profile: EMPTY_MISSION_PROFILE,
        },
      })
    ).id;
  const overview = async () => {
    const res = await inject({ method: 'GET', url: '/api/missions/overview' });
    expect(res.statusCode).toBe(200);
    return MissionOverviewList.parse(res.json());
  };

  it('counts the searchers and gives no Coverage while no polygon has one', async () => {
    const missionId = await newMission('מסע');
    await addParticipant(ctx.db, { missionId, callsign: 1 });
    await addParticipant(ctx.db, { missionId, callsign: 2 });
    expect(await overview()).toEqual([{ missionId, searcherCount: 2, coverage: null }]);
  });

  it('averages the Coverage of the polygons by area and skips deleted ones', async () => {
    const missionId = await newMission('מסע');
    const insert = (west: number, size: number, coverage: number | null, deletedAt?: Date) =>
      ctx.db
        .insert(polygons)
        .values({ missionId, name: 'p', geometry: square(west, size), coverage, deletedAt: deletedAt ?? null });
    await insert(35.1, 0.01, 80);
    await insert(35.2, 0.03, 40);
    await insert(35.3, 0.01, null);
    await insert(35.4, 0.05, 0, new Date());
    // Areas 1 : 9, so (80 * 1 + 40 * 9) / 10 = 44.
    expect(await overview()).toEqual([{ missionId, searcherCount: 0, coverage: 44 }]);
    await ctx.db.update(polygons).set({ coverage: 60 }).where(eq(polygons.missionId, missionId));
    expect((await overview())[0]?.coverage).toBe(60);
  });

  it("lists only the commander's own missions and is closed to searchers", async () => {
    const mine = await newMission('שלי');
    const other = await signInCommander(ctx);
    await createMission(ctx.db, {
      name: 'של אחר',
      rallyPoint,
      lkp,
      commanderId: other.userId,
      missingPerson: {
        name: null,
        age: null,
        disappearedAt: null,
        description: null,
        additionalInfo: null,
        profile: EMPTY_MISSION_PROFILE,
      },
    });
    expect((await overview()).map((o) => o.missionId)).toEqual([mine]);
    const searcher = await signInSearcher(ctx);
    const res = await injectAs(ctx, searcher)({ method: 'GET', url: '/api/missions/overview' });
    expect(res.statusCode).toBe(403);
  });
});
