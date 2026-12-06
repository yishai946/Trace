import {
  Mission,
  MissionPolygon,
  MissionPolygonList,
  TimelineEventList,
  type MissionEvent,
  type TimelineEvent,
  type TrackPointInput,
} from '@trace/schemas';
import type { Polygon } from 'geojson';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { assignments } from '../../db/schema';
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

const rect = (south: number, north: number): Polygon => ({
  type: 'Polygon',
  coordinates: [
    [
      [35.13, south],
      [35.1311, south],
      [35.1311, north],
      [35.13, north],
      [35.13, south],
    ],
  ],
});

/** Twelve fixes five seconds apart along `lat`, walking east across the whole width (about 2 m/s). */
const row = (lat: number, startSecond: number): TrackPointInput[] =>
  Array.from({ length: 12 }, (_, i) => ({
    position: [35.13 + i * 0.0001, lat],
    recordedAt: new Date(Date.parse('2026-10-03T13:00:00Z') + (startSecond + i * 5) * 1000).toISOString(),
    context: 'search',
  }));

describe('Coverage threshold alerts (UC-S02, decision 55)', () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;
  let missionId: string;
  let polygonId: string;
  let searcher: TestUser & { searcherId: string };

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
      payload: { name: 'גזרה א', geometry: rect(31.78, 31.780675) },
    });
    polygonId = MissionPolygon.parse(polygon.json()).id;
    searcher = await signInSearcher(ctx);
    const id = await addParticipant(ctx.db, { missionId, callsign: 4, searcherId: searcher.searcherId, polygonId });
    await ctx.db.insert(assignments).values({
      participationId: id,
      polygonId,
      assignedBy: commanderUser.userId,
      assignedAt: new Date('2026-10-03T12:00:00Z'),
    });
  });

  const upload = (points: TrackPointInput[]) =>
    injectAs(ctx, searcher)({ method: 'POST', url: `/api/missions/${missionId}/track-points`, payload: { points } });
  const coverage = async () => {
    const res = await commander({ method: 'GET', url: `/api/missions/${missionId}/polygons` });
    return MissionPolygonList.parse(res.json())[0]?.coverage;
  };
  const thresholds = async (): Promise<TimelineEvent[]> => {
    const res = await commander({ method: 'GET', url: `/api/missions/${missionId}/timeline` });
    return TimelineEventList.parse(res.json()).filter((e) => e.type === 'coverage.threshold_reached');
  };

  /**
   * One walk east along each row of hex cells (rows are 9 m apart, a walk on a row covers only that row). The polygon is
   * 75 m high, nine rows: six rows are about 73 percent, seven about 85, eight about 97.
   */
  const rowLat = (index: number) => 31.78 + index * 0.000081;
  const walkRow = (index: number) => upload(row(rowLat(index), index * 600));
  const walkRows = async (count: number) => {
    for (let i = 0; i < count; i++) await walkRow(i);
  };
  const published = async (action: () => Promise<unknown>) => {
    const events: MissionEvent[] = [];
    const publish = ctx.realtime.publish.bind(ctx.realtime);
    ctx.realtime.publish = (event) => {
      events.push(event);
      publish(event);
    };
    await action();
    ctx.realtime.publish = publish;
    return events;
  };
  const reshape = (geometry: Polygon) =>
    commander({
      method: 'PATCH',
      url: `/api/missions/${missionId}/polygons/${polygonId}`,
      payload: { geometry, confirmSearchersOutside: true },
    });

  it('raises nothing below 80 percent', async () => {
    await walkRows(6);

    const percent = await coverage();
    expect(percent).toBeGreaterThan(60);
    expect(percent).toBeLessThan(80);
    expect(await thresholds()).toEqual([]);
  });

  it('records one system alert on the polygon when Coverage crosses 80 and tells the commander at once', async () => {
    await walkRows(6);
    const events = await published(() => walkRow(6));

    const alerts = await thresholds();
    expect(alerts).toHaveLength(1);
    expect(alerts[0]).toMatchObject({
      type: 'coverage.threshold_reached',
      actor: { kind: 'system' },
      subject: { kind: 'polygon', id: polygonId, label: 'גזרה א' },
      details: { threshold: 80 },
    });
    expect(events.find((e) => e.type === 'timeline.recorded')).toMatchObject({
      missionId,
      event: { type: 'coverage.threshold_reached', details: { threshold: 80 } },
    });
  });

  it('records 90 separately, and neither threshold again while the search goes on', async () => {
    await walkRows(8);
    await walkRow(8);
    await upload(row(rowLat(3), 6000));

    const alerts = await thresholds();
    expect(alerts.map((e) => e.details)).toEqual([{ threshold: 80 }, { threshold: 90 }]);
  });

  it('records both thresholds when one batch crosses both', async () => {
    await upload(Array.from({ length: 9 }, (_, i) => row(rowLat(i), i * 100)).flat());

    expect(await coverage()).toBeGreaterThanOrEqual(90);
    expect((await thresholds()).map((e) => e.details)).toEqual([{ threshold: 80 }, { threshold: 90 }]);
  });

  it('records a threshold once even when Coverage falls below it and rises again (decision 55)', async () => {
    await walkRows(7);
    expect(await thresholds()).toHaveLength(1);

    expect((await reshape(rect(31.78, 31.7818))).statusCode).toBe(200);
    expect(await coverage()).toBeLessThan(80);
    expect((await reshape(rect(31.78, 31.780675))).statusCode).toBe(200);

    expect(await coverage()).toBeGreaterThanOrEqual(80);
    expect(await thresholds()).toHaveLength(1);
  });

  it('records the threshold a new boundary pushes Coverage over', async () => {
    await walkRows(6);
    expect(await thresholds()).toEqual([]);

    const events = await published(() => reshape(rect(31.78, 31.7806)));

    expect(await coverage()).toBeGreaterThanOrEqual(80);
    expect((await thresholds()).map((e) => e.details)).toEqual([{ threshold: 80 }]);
    expect(events.some((e) => e.type === 'timeline.recorded' && e.event.type === 'coverage.threshold_reached')).toBe(
      true,
    );
  });

  it('raises nothing when points are outside the polygon', async () => {
    await upload(row(31.79, 0));

    expect(await coverage()).toBe(0);
    expect(await thresholds()).toEqual([]);
  });
});
