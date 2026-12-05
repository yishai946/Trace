import { CoverageAreaList, Mission, MissionPolygon, MissionPolygonList, type TrackPointInput } from '@trace/schemas';
import type { Polygon } from 'geojson';
import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assignments, polygonCoverage } from '../../db/schema';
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
import { updatePolygonCoverage } from './polygons.coverage';

const SQUARE: Polygon = {
  type: 'Polygon',
  coordinates: [
    [
      [35.13, 31.78],
      [35.131, 31.78],
      [35.131, 31.781],
      [35.13, 31.781],
      [35.13, 31.78],
    ],
  ],
};
const ASSIGNED_AT = new Date('2026-10-03T12:00:00Z');

/** Eight fixes five seconds apart, walking east along `lat`, the first one `startSecond` seconds after 13:00. */
const walk = (lat: number, startSecond = 0): TrackPointInput[] =>
  Array.from({ length: 8 }, (_, i) => ({
    position: [35.13 + i * 0.000125, lat],
    recordedAt: new Date(Date.parse('2026-10-03T13:00:00Z') + (startSecond + i * 5) * 1000).toISOString(),
    context: 'search',
  }));

describe('the Coverage kept between batches (UC-S02)', () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;
  let missionId: string;
  let polygonId: string;
  let searcher: TestUser;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());

  beforeEach(async () => {
    await resetDb(ctx.db);
    const commanderUser = await signInCommander(ctx);
    commander = injectAs(ctx, commanderUser);
    const mission = await commander({
      method: 'POST',
      url: '/api/missions',
      payload: {
        name: 'מסע',
        rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
        lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T13:05:00+03:00' },
      },
    });
    missionId = Mission.parse(mission.json()).id;
    const polygon = await commander({
      method: 'POST',
      url: `/api/missions/${missionId}/polygons`,
      payload: { geometry: SQUARE },
    });
    polygonId = MissionPolygon.parse(polygon.json()).id;
    const user = await signInSearcher(ctx);
    searcher = user;
    const participationId = await addParticipant(ctx.db, {
      missionId,
      callsign: 4,
      searcherId: user.searcherId,
      polygonId,
    });
    await ctx.db.insert(assignments).values({
      participationId,
      polygonId,
      assignedBy: commanderUser.userId,
      assignedAt: ASSIGNED_AT,
    });
  });

  const upload = (points: TrackPointInput[]) =>
    injectAs(ctx, searcher)({ method: 'POST', url: `/api/missions/${missionId}/track-points`, payload: { points } });
  const coverage = async () => {
    const res = await commander({ method: 'GET', url: `/api/missions/${missionId}/polygons` });
    return MissionPolygonList.parse(res.json())[0]?.coverage;
  };
  const storedCursors = async () => {
    const [row] = await ctx.db.select().from(polygonCoverage).where(eq(polygonCoverage.polygonId, polygonId));
    return row ? Object.values(z.record(z.string(), z.unknown()).parse(row.cursors)) : [];
  };

  it('counts a batch that follows the first one on top of it, like one batch of all the points', async () => {
    await upload(walk(31.7803));
    await upload(walk(31.7806, 100));
    await upload(walk(31.7809, 200));
    const incremental = await coverage();

    await ctx.db.delete(polygonCoverage);
    await updatePolygonCoverage(ctx.deps, polygonId);

    expect(incremental).not.toBeNull();
    expect(await coverage()).toBe(incremental);
  });

  it('counts points that arrive late as if they had arrived in order', async () => {
    await upload(walk(31.7809, 200));
    await upload(walk(31.7803));
    const late = await coverage();
    await upload(walk(31.7806, 100));
    const lateAll = await coverage();

    await ctx.db.delete(polygonCoverage);
    await updatePolygonCoverage(ctx.deps, polygonId);

    expect(late).toBeGreaterThan(0);
    expect(lateAll).toBeGreaterThan(late ?? 0);
    expect(await coverage()).toBe(lateAll);
  });

  it('remembers where each assignment was counted up to', async () => {
    expect(await storedCursors()).toHaveLength(0);
    await upload(walk(31.7803));
    expect(await storedCursors()).toHaveLength(1);
  });

  it('leaves the recalculation to the scheduler when there is one, and counts when it runs', async () => {
    const queued: string[] = [];
    ctx.deps.coverageScheduler = {
      schedule: async (id) => {
        queued.push(id);
      },
    };
    try {
      await upload(walk(31.7805));
      expect(queued).toEqual([polygonId]);
      expect(await coverage()).toBeNull();

      await updatePolygonCoverage(ctx.deps, polygonId);
      expect(await coverage()).toBeGreaterThan(0);
    } finally {
      ctx.deps.coverageScheduler = undefined;
    }
  });

  it('recalculates at once when the scheduler fails, so the saved points are not left uncounted', async () => {
    ctx.deps.coverageScheduler = {
      schedule: async () => {
        throw new Error('queue down');
      },
    };
    try {
      const res = await upload(walk(31.7805));
      expect(res.statusCode).toBeLessThan(300);
      expect(await coverage()).toBeGreaterThan(0);
    } finally {
      ctx.deps.coverageScheduler = undefined;
    }
  });

  it('lists the searched ground for the map, only for polygons that have some', async () => {
    const areas = async () => {
      const res = await commander({ method: 'GET', url: `/api/missions/${missionId}/coverage-areas` });
      expect(res.statusCode).toBe(200);
      return CoverageAreaList.parse(res.json());
    };
    expect(await areas()).toEqual([]);

    await upload(walk(31.7805));
    const [area] = await areas();
    expect(area?.polygonId).toBe(polygonId);
    expect(['Polygon', 'MultiPolygon']).toContain(area?.geometry.type);
    expect(area?.geometry.coordinates.length).toBeGreaterThan(0);
  });

  it('counts the ground of a polygon searched before it was kept, and says so when it is ready', async () => {
    await upload(walk(31.7805));
    await ctx.db.delete(polygonCoverage);
    const res = await commander({ method: 'GET', url: `/api/missions/${missionId}/coverage-areas` });
    expect(CoverageAreaList.parse(res.json()).map((a) => a.polygonId)).toEqual([polygonId]);
  });

  it('is closed to someone who is not in the mission', async () => {
    const stranger = await signInSearcher(ctx);
    const res = await injectAs(ctx, stranger)({ method: 'GET', url: `/api/missions/${missionId}/coverage-areas` });
    expect(res.statusCode).toBeGreaterThanOrEqual(400);
    expect(res.statusCode).toBeLessThan(500);
  });
});
