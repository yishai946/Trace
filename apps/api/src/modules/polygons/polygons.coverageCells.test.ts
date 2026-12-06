import {
  Mission,
  MissionPolygon,
  MissionPolygonList,
  PolygonCoverageCellsList,
  type TrackPointInput,
} from '@trace/schemas';
import type { Polygon } from 'geojson';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { assignments, polygonCells, polygonCoverage, polygons } from '../../db/schema';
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
import { recountCells } from '../../db/recountCells';

const SQUARE: Polygon = {
  type: 'Polygon',
  coordinates: [
    [
      [35.13, 31.78],
      [35.1311, 31.78],
      [35.1311, 31.7803],
      [35.13, 31.7803],
      [35.13, 31.78],
    ],
  ],
};

const T0 = Date.parse('2026-10-03T13:00:00Z');

/** Fixes every 5 s walking east at 2 m/s along `lat`, or standing in place at the west end when `still`. */
const walk = (lat: number, count: number, { start = 0, still = false }: { start?: number; still?: boolean } = {}) =>
  Array.from({ length: count }, (_, i): TrackPointInput => ({
    position: [35.13 + (still ? (i % 2) * 0.00002 : i * 0.0001), lat],
    recordedAt: new Date(T0 + (start + i * 5) * 1000).toISOString(),
    accuracy: 8,
    context: 'search',
  }));

describe('Coverage cells (UC-S02)', () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;
  let missionId: string;
  let polygonId: string;
  let commanderId: string;
  const searchers: (TestUser & { searcherId: string; participationId: string })[] = [];

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());

  beforeEach(async () => {
    await resetDb(ctx.db);
    searchers.length = 0;
    const user = await signInCommander(ctx);
    commanderId = user.userId;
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
    const polygon = await commander({
      method: 'POST',
      url: `/api/missions/${missionId}/polygons`,
      payload: { name: 'גזרה', geometry: SQUARE },
    });
    polygonId = MissionPolygon.parse(polygon.json()).id;
  });

  async function addSearcher(callsign: number) {
    const searcher = await signInSearcher(ctx);
    const participationId = await addParticipant(ctx.db, {
      missionId,
      callsign,
      searcherId: searcher.searcherId,
      polygonId,
    });
    await ctx.db.insert(assignments).values({
      participationId,
      polygonId,
      assignedBy: commanderId,
      assignedAt: new Date('2026-10-03T12:00:00Z'),
    });
    const added = { ...searcher, participationId };
    searchers.push(added);
    return added;
  }
  const upload = (who: TestUser, points: TrackPointInput[]) =>
    injectAs(ctx, who)({ method: 'POST', url: `/api/missions/${missionId}/track-points`, payload: { points } });
  const cells = async () => {
    const res = await commander({ method: 'GET', url: `/api/missions/${missionId}/coverage-cells` });
    expect(res.statusCode).toBe(200);
    return PolygonCoverageCellsList.parse(res.json());
  };
  const coverage = async () =>
    MissionPolygonList.parse((await commander({ method: 'GET', url: `/api/missions/${missionId}/polygons` })).json())[0]
      ?.coverage;

  it('lists every polygon with its grid origin, and no cells before anyone searched', async () => {
    const [entry] = await cells();
    expect(entry).toMatchObject({ polygonId, origin: [35.13, 31.78], cells: [] });
  });

  it('records the cells a walk covers, each with one visitor, and the Coverage follows from their area', async () => {
    const first = await addSearcher(1);
    await upload(first, walk(31.78001, 12));

    const [entry] = await cells();
    expect(entry?.cells.length).toBeGreaterThan(10);
    expect(entry?.cells.every((c) => c.visitors === 1)).toBe(true);
    expect(await coverage()).toBeGreaterThan(0);
  });

  it('counts a second searcher on the same cells as visitors, not as more Coverage', async () => {
    const first = await addSearcher(1);
    const second = await addSearcher(2);
    await upload(first, walk(31.78001, 12));
    const percent = await coverage();
    await upload(second, walk(31.78001, 12));

    const [entry] = await cells();
    expect(entry?.cells.some((c) => c.visitors === 2)).toBe(true);
    expect(await coverage()).toBe(percent);
  });

  it('does not count the same searcher passing again as another visitor', async () => {
    const first = await addSearcher(1);
    await upload(first, walk(31.78001, 12));
    await upload(first, walk(31.78001, 12, { start: 600 }));

    const [entry] = await cells();
    expect(entry?.cells.every((c) => c.visitors === 1)).toBe(true);
  });

  it('covers nothing while the searcher stands still with noisy fixes', async () => {
    const first = await addSearcher(1);
    await upload(first, walk(31.78001, 40, { still: true }));

    const [entry] = await cells();
    expect(entry?.cells).toEqual([]);
    expect(await coverage()).toBe(0);
  });

  it('gives the same cells for a track sent in two batches as in one', async () => {
    const whole = await addSearcher(1);
    const split = await addSearcher(2);
    const points = walk(31.78001, 16);
    await upload(whole, points);
    await upload(split, points.slice(0, 8));
    await upload(split, points.slice(8));

    const [entry] = await cells();
    const byPolygon = await ctx.db.select().from(polygonCells);
    const keys = (id: string) =>
      byPolygon
        .filter((c) => c.participationId === id)
        .map((c) => `${c.q},${c.r}`)
        .sort();
    expect(keys(split.participationId)).toEqual(keys(whole.participationId));
    expect(entry?.cells.every((c) => c.visitors === 2)).toBe(true);
  });

  it('counts a batch that arrives late, dated before the last one, without a duplicate cell', async () => {
    const first = await addSearcher(1);
    const points = walk(31.78001, 16);
    await upload(first, points.slice(8));
    await upload(first, points.slice(0, 8));

    const rows = await ctx.db.select().from(polygonCells);
    expect(new Set(rows.map((c) => `${c.q},${c.r}`)).size).toBe(rows.length);
    const whole = await addSearcher(2);
    await upload(whole, points);
    const wholeCells = (await ctx.db.select().from(polygonCells)).filter(
      (c) => c.participationId === whole.participationId,
    );
    expect(rows.length).toBe(wholeCells.length);
  });

  it('ignores points recorded before the searcher was assigned', async () => {
    const first = await addSearcher(1);
    await ctx.db
      .update(assignments)
      .set({ assignedAt: new Date(T0 + 3_600_000) })
      .where(eq(assignments.participationId, first.participationId));
    await upload(first, walk(31.78001, 12));

    expect((await cells())[0]?.cells).toEqual([]);
  });

  it('counts again from the stored points when the polygon was counted before cells existed', async () => {
    const first = await addSearcher(1);
    await upload(first, walk(31.78001, 12));
    const expected = await coverage();
    await ctx.db.delete(polygonCells);
    await ctx.db.update(polygonCoverage).set({ cellsCounted: false }).where(eq(polygonCoverage.polygonId, polygonId));
    await ctx.db.update(polygons).set({ coverage: 1 }).where(eq(polygons.id, polygonId));
    await upload(first, walk(31.78001, 12, { start: 600 }));

    expect(await coverage()).toBe(expected);
  });

  it('counts the cells again right after the migrations when they were reset, also with no new points', async () => {
    const first = await addSearcher(1);
    await upload(first, walk(31.78001, 12));
    const before = (await cells())[0]?.cells;
    await ctx.db.delete(polygonCells);
    await ctx.db.update(polygonCoverage).set({ cellsCounted: false });

    expect(await recountCells(ctx.db)).toBe(1);
    expect((await cells())[0]?.cells).toEqual(before);
    expect(await recountCells(ctx.db)).toBe(0);
  });

  it('answers 404 for a mission the caller is not in', async () => {
    const stranger = injectAs(ctx, await signInCommander(ctx));
    const res = await stranger({ method: 'GET', url: `/api/missions/${missionId}/coverage-cells` });
    expect([403, 404]).toContain(res.statusCode);
  });
});
