import { Mission, MissionPolygon, MissionPolygonList, type TrackPointInput } from '@trace/schemas';
import type { Polygon } from 'geojson';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assignments, participations, polygonCells } from '../../db/schema';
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
  const sample = async () => {
    const [row] = await ctx.db.select({ sample: participations.coverageSample }).from(participations);
    return row?.sample ?? null;
  };
  const forget = async () => {
    await ctx.db.delete(polygonCells);
    await ctx.db.update(participations).set({ coverageSample: null });
  };

  it('counts a batch that follows the first one on top of it, like one batch of all the points', async () => {
    await upload(walk(31.7803));
    await upload(walk(31.7806, 100));
    await upload(walk(31.7809, 200));
    const incremental = await coverage();

    await forget();
    await upload([...walk(31.7803), ...walk(31.7806, 100), ...walk(31.7809, 200)]);

    expect(incremental).toBeGreaterThan(0);
    expect(await coverage()).toBe(incremental);
  });

  it('counts points that arrive late too', async () => {
    await upload(walk(31.7809, 200));
    const first = await coverage();
    await upload(walk(31.7803));

    expect(await coverage()).toBeGreaterThan(first ?? 0);
  });

  it('keeps only the newest Searching fix between batches, not the route (decision 103)', async () => {
    expect(await sample()).toBeNull();
    const points = walk(31.7803);
    await upload(points);
    const last = points.at(-1);
    expect(await sample()).toMatchObject({ position: last?.position, recordedAt: Date.parse(last?.recordedAt ?? '') });
    await upload(walk(31.7806, -100));
    expect(await sample()).toMatchObject({ recordedAt: Date.parse(last?.recordedAt ?? '') });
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
      // Searched, so no longer null; the percent waits for the scheduler.
      expect(await coverage()).toBe(0);

      await updatePolygonCoverage(ctx.deps, polygonId);
      expect(await coverage()).toBeGreaterThan(0);
    } finally {
      ctx.deps.coverageScheduler = undefined;
    }
  });

  it('recalculates at once when the scheduler fails, so the counted cells are not left out of the Coverage', async () => {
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
});
