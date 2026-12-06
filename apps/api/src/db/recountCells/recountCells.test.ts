import { Mission, MissionPolygon, PolygonCoverageCellsList, type TrackPointInput } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { recountCells } from '.';
import {
  addParticipant,
  createTestApp,
  injectAs,
  resetDb,
  signInCommander,
  signInSearcher,
  type TestContext,
} from '../../testing';
import { assignments, polygonCells, polygonCoverage, polygons } from '../schema';

const T0 = Date.parse('2026-10-03T13:00:00Z');

/** Fixes every 5 s walking east at 2 m/s along one line inside the polygon. */
const walk = (count: number): TrackPointInput[] =>
  Array.from({ length: count }, (_, i) => ({
    position: [35.13 + i * 0.0001, 31.78001],
    recordedAt: new Date(T0 + i * 5000).toISOString(),
    accuracy: 8,
    context: 'search',
  }));

describe('recountCells', () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;
  let missionId: string;
  let polygonId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());

  beforeEach(async () => {
    await resetDb(ctx.db);
    const user = await signInCommander(ctx);
    commander = injectAs(ctx, user);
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
    const square = [
      [35.13, 31.78],
      [35.1311, 31.78],
      [35.1311, 31.7803],
      [35.13, 31.7803],
      [35.13, 31.78],
    ];
    const polygon = await commander({
      method: 'POST',
      url: `/api/missions/${missionId}/polygons`,
      payload: { name: 'גזרה', geometry: { type: 'Polygon', coordinates: [square] } },
    });
    polygonId = MissionPolygon.parse(polygon.json()).id;
    const searcher = await signInSearcher(ctx);
    const participationId = await addParticipant(ctx.db, {
      missionId,
      callsign: 1,
      searcherId: searcher.searcherId,
      polygonId,
    });
    await ctx.db.insert(assignments).values({
      participationId,
      polygonId,
      assignedBy: user.userId,
      assignedAt: new Date('2026-10-03T12:00:00Z'),
    });
    await injectAs(
      ctx,
      searcher,
    )({
      method: 'POST',
      url: `/api/missions/${missionId}/track-points`,
      payload: { points: walk(12) },
    });
  });

  const cells = async () => {
    const res = await commander({ method: 'GET', url: `/api/missions/${missionId}/coverage-cells` });
    return PolygonCoverageCellsList.parse(res.json())[0]?.cells;
  };
  const reset = async () => {
    await ctx.db.delete(polygonCells);
    await ctx.db.update(polygonCoverage).set({ cellsCounted: false });
  };

  it('counts the cells again after a reset, with no new points, and finds nothing to do the second time', async () => {
    const before = await cells();
    expect(before?.length).toBeGreaterThan(0);
    await reset();

    expect(await recountCells(ctx.db)).toBe(1);
    expect(await cells()).toEqual(before);
    expect(await recountCells(ctx.db)).toBe(0);
  });

  it('skips a deleted polygon', async () => {
    await reset();
    await ctx.db.update(polygons).set({ deletedAt: new Date() }).where(eq(polygons.id, polygonId));

    expect(await recountCells(ctx.db)).toBe(0);
  });
});
