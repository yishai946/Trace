import { Mission, MissionPolygon, ProbabilityResponse, type MissionEvent, type TrackPointInput } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import type { Polygon } from 'geojson';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assignments, polygonCells, probabilityCells, probabilityMaps } from '../../db/schema';
import { updateForSearch } from './probability.update';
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

// About 95 m wide and 111 m tall, 1.4 km from the LKP: inside the map of a hiker, whose cells are about 380 m across,
// so one search lowers the cell it went through by a couple of percent, not more.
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

const walk = (lat: number, startSecond = 0): TrackPointInput[] =>
  Array.from({ length: 8 }, (_, i) => ({
    position: [35.13 + i * 0.000125, lat],
    recordedAt: new Date(Date.parse('2026-10-03T13:00:00Z') + (startSecond + i * 5) * 1000).toISOString(),
    context: 'search',
  }));

describe('the probability map after a search (UC-S06)', { timeout: 60_000 }, () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;
  let commanderId: string;
  let missionId: string;
  let polygonId: string;
  let events: MissionEvent[];

  beforeAll(async () => {
    ctx = await createTestApp();
    const publish = ctx.realtime.publish.bind(ctx.realtime);
    ctx.realtime.publish = (event) => {
      events.push(event);
      publish(event);
    };
  });
  afterAll(() => ctx.close());

  beforeEach(async () => {
    events = [];
    await resetDb(ctx.db);
    const user = await signInCommander(ctx);
    commanderId = user.userId;
    commander = injectAs(ctx, user);
    const created = await commander({
      method: 'POST',
      url: '/api/missions',
      payload: {
        name: 'מסע',
        missingPerson: { name: 'נועם', profile: { lpbCategory: 'hiker', terrainType: 'dry-mountain' } },
        rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
        lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T13:05:00+03:00' },
      },
    });
    missionId = Mission.parse(created.json()).id;
    await commander({
      method: 'PUT',
      url: `/api/missions/${missionId}/details`,
      payload: {
        name: 'מסע',
        missingPerson: { name: 'נועם', profile: { lpbCategory: 'hiker', terrainType: 'dry-mountain' } },
      },
    });
    const polygon = await commander({
      method: 'POST',
      url: `/api/missions/${missionId}/polygons`,
      payload: { geometry: SQUARE },
    });
    polygonId = MissionPolygon.parse(polygon.json()).id;
  });

  async function searcher(callsign: number) {
    const user = await signInSearcher(ctx);
    const id = await addParticipant(ctx.db, { missionId, callsign, searcherId: user.searcherId, polygonId });
    await ctx.db.insert(assignments).values({
      participationId: id,
      polygonId,
      assignedBy: commanderId,
      assignedAt: new Date('2026-10-03T12:00:00Z'),
      endedAt: null,
    });
    return { user, participationId: id };
  }
  const upload = (points: TrackPointInput[], as: TestUser) =>
    injectAs(ctx, as)({ method: 'POST', url: `/api/missions/${missionId}/track-points`, payload: { points } });
  const read = async () =>
    ProbabilityResponse.parse(
      (await commander({ method: 'GET', url: `/api/missions/${missionId}/probability` })).json(),
    );
  const initialOf = async () => {
    const rows = await ctx.db
      .select({ q: probabilityCells.q, r: probabilityCells.r, p: probabilityCells.pInitial })
      .from(probabilityCells)
      .innerJoin(probabilityMaps, eq(probabilityMaps.id, probabilityCells.mapId))
      .where(eq(probabilityMaps.missionId, missionId));
    return new Map(rows.map((row) => [`${row.q},${row.r}`, row.p]));
  };
  const updates = () => events.filter((event) => event.type === 'probability.updated');
  const sum = (map: Awaited<ReturnType<typeof read>>['map']) =>
    (map?.cells.reduce((total, cell) => total + cell.p, 0) ?? 0) + (map?.rowProbability ?? 0);

  it('lowers the cells that were searched, keeps the others in proportion, and tells the commander once', async () => {
    const before = (await read()).map;
    const first = await searcher(4);
    events = [];
    expect((await upload(walk(31.7805), first.user)).statusCode).toBeLessThan(300);

    const after = (await read()).map;
    if (!before || !after) throw new Error('no map');
    expect(after.version).toBe(before.version);
    expect(sum(after)).toBeCloseTo(1, 6);
    const initial = await initialOf();
    const lowered = after.cells.filter((cell) => cell.p < (initial.get(`${cell.q},${cell.r}`) ?? 0) * 0.995);
    expect(lowered.length).toBeGreaterThan(0);
    // The cells nobody searched keep their proportions to each other, and so does the rest of the world.
    const untouched = after.cells.filter((cell) => !lowered.includes(cell));
    const [a, b] = [untouched[10], untouched[200]];
    if (!a || !b) throw new Error('too few cells');
    expect(a.p / b.p).toBeCloseTo((initial.get(`${a.q},${a.r}`) ?? 0) / (initial.get(`${b.q},${b.r}`) ?? 1), 6);
    expect(after.rowProbability / a.p).toBeCloseTo(before.rowProbability / (initial.get(`${a.q},${a.r}`) ?? 1), 6);
    expect(Date.parse(after.updatedAt)).toBeGreaterThan(Date.parse(before.updatedAt));
    expect(updates()).toHaveLength(1);
    expect(updates()[0]).toMatchObject({ missionId, version: before.version });
  });

  it('never takes a searched cell to zero: the coverage is an estimate', async () => {
    const first = await searcher(4);
    await upload(walk(31.7805), first.user);
    for (const cell of (await read()).map?.cells ?? []) expect(cell.p).toBeGreaterThan(0);
  });

  it('lowers the cells further when another searcher goes through them, but not when the same one does again', async () => {
    const first = await searcher(4);
    await upload(walk(31.7805), first.user);
    const once = (await read()).map;
    events = [];
    await upload(walk(31.7805, 600), first.user);
    expect((await read()).map?.updatedAt).toBe(once?.updatedAt);
    expect(updates()).toHaveLength(0);

    const second = await searcher(5);
    await upload(walk(31.7805), second.user);
    const twice = (await read()).map;
    if (!once || !twice) throw new Error('no map');
    const onceByKey = new Map(once.cells.map((cell) => [`${cell.q},${cell.r}`, cell.p]));
    expect(twice.cells.some((cell) => cell.p < (onceByKey.get(`${cell.q},${cell.r}`) ?? 0) * 0.995)).toBe(true);
    expect(updates()).toHaveLength(1);
  });

  it('applies the coverage that exists to the map of a new LKP', async () => {
    const first = await searcher(4);
    await upload(walk(31.7805), first.user);
    const added = await commander({
      method: 'POST',
      url: `/api/missions/${missionId}/sightings`,
      payload: {
        position: { type: 'Point', coordinates: [35.135, 31.775] },
        observedAt: '2026-10-03T14:22:00+03:00',
        description: 'נצפה',
        source: 'witness',
      },
    });
    const decided = await commander({
      method: 'PUT',
      url: `/api/missions/${missionId}/sightings/${added.json<{ id: string }>().id}/lkp-decision`,
      payload: { decision: 'accepted' },
    });
    expect(decided.statusCode).toBe(200);
    const map = (await read()).map;
    if (!map) throw new Error('no map');
    expect(map.version).toBeGreaterThan(1);
    const rows = await ctx.db
      .select({ initial: probabilityCells.pInitial, current: probabilityCells.pCurrent })
      .from(probabilityCells)
      .innerJoin(probabilityMaps, eq(probabilityMaps.id, probabilityCells.mapId))
      .where(eq(probabilityMaps.version, map.version));
    expect(rows.some((row) => row.current < row.initial * 0.995)).toBe(true);
    expect(sum(map)).toBeCloseTo(1, 6);
  });

  it('takes seconds, not minutes, to update after a minute of search by 20 searchers', async () => {
    const first = await searcher(1);
    await upload(walk(31.7805), first.user);
    // A minute of walking at 1.4 m/s over a 20 m strip is about 120 coverage cells a searcher.
    const rows = [];
    for (let callsign = 2; callsign <= 20; callsign++) {
      const { participationId } = await searcher(callsign);
      for (let i = 0; i < 120; i++) {
        rows.push({
          polygonId,
          q: i - 60,
          r: callsign - 11,
          participationId,
          firstAt: new Date('2026-10-03T13:00:00Z'),
          lastAt: new Date('2026-10-03T13:01:00Z'),
        });
      }
    }
    await ctx.db.insert(polygonCells).values(rows);
    const started = performance.now();
    const updated = await updateForSearch(ctx.deps, missionId);
    const ms = Math.round(performance.now() - started);
    process.stdout.write(`COVERAGE_UPDATE_MS=${ms}\n`);
    expect(updated).not.toBeNull();
    expect(ms).toBeLessThan(5000);
  });
});
