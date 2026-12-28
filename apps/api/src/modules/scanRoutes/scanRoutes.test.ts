import {
  ApiError,
  Mission,
  MissionPolygon,
  OwnScanRoute,
  PolygonScanRoutes,
  ScanRoutesProposal,
  type MissionEvent,
  type SaveScanRoutesBody,
} from '@trace/schemas';
import type { Polygon } from 'geojson';
import { eq } from 'drizzle-orm';
import { asGeoJson } from '../../db/geometry';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { cellsOfPolygon } from '@trace/geo';
import { missions, polygonCells, polygons } from '../../db/schema';
import { originOf } from '../polygons/polygons.coverageCells';
import { ASHKELON_DUNES, clearTerrain, insertTerrainFixture } from '../terrain/fixtures';
import {
  addParticipant,
  createTestApp,
  injectAs,
  resetDb,
  signInCommander,
  signInSearcher,
  type TestContext,
} from '../../testing';

/** About 300 m by 300 m near the rally point. */
const AREA: Polygon = {
  type: 'Polygon',
  coordinates: [
    [
      [35.122, 31.77],
      [35.125, 31.77],
      [35.125, 31.7727],
      [35.122, 31.7727],
      [35.122, 31.77],
    ],
  ],
};
const INSIDE: [number, number] = [35.1235, 31.7713];

const errorCode = (res: { json: () => unknown }) => ApiError.parse(res.json()).error.code;

describe('scan routes (#605)', () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;
  let missionId: string;
  let polygonId: string;
  let published: MissionEvent[];

  beforeAll(async () => {
    ctx = await createTestApp();
    const publish = ctx.realtime.publish.bind(ctx.realtime);
    ctx.realtime.publish = (event, options) => {
      published.push(event);
      publish(event, options);
    };
  });
  afterAll(() => ctx.close());

  beforeEach(async () => {
    await resetDb(ctx.db);
    published = [];
    commander = injectAs(ctx, await signInCommander(ctx));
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
      payload: { name: 'ואדי', geometry: AREA },
    });
    polygonId = MissionPolygon.parse(polygon.json()).id;
  });

  const base = () => `/api/missions/${missionId}/polygons/${polygonId}/scan-routes`;
  /** A searcher assigned to the polygon who reported a position just now, so they count as online. */
  const assign = (callsign: number, searcherId?: string) =>
    addParticipant(ctx.db, { missionId, callsign, polygonId, position: INSIDE, searcherId });
  const propose = (payload: object = {}) => commander({ method: 'POST', url: `${base()}/proposal`, payload });
  const proposalOf = async (payload: object = {}) => ScanRoutesProposal.parse((await propose(payload)).json());
  const save = (body: SaveScanRoutesBody) => commander({ method: 'PUT', url: base(), payload: body });

  it('proposes one route per assigned searcher, and saves nothing', async () => {
    const ids = [await assign(1), await assign(2), await assign(3)];
    const res = await propose({ spacingMeters: 20 });
    expect(res.statusCode).toBe(200);
    const proposal = ScanRoutesProposal.parse(res.json());
    expect(proposal).toMatchObject({ polygonId, spacingMeters: 20 });
    expect(proposal.routes.map((r) => r.participantId)).toEqual(ids);
    const times = proposal.routes.map((r) => r.walkSeconds);
    expect(Math.max(...times) / Math.min(...times)).toBeLessThanOrEqual(1.15);

    const saved = PolygonScanRoutes.parse((await commander({ method: 'GET', url: base() })).json());
    expect(saved).toEqual({ polygonId, spacingMeters: null, approvedAt: null, stale: false, routes: [] });
  });

  it('takes the spacing from the land cover when none is given', async () => {
    await assign(1);
    await assign(2);
    // No terrain is imported in the test database: the spacing for unknown ground.
    expect((await proposalOf()).spacingMeters).toBe(25);
  });

  it('tells the commander that no terrain data means nothing was checked for water or steep ground (#974)', async () => {
    await assign(1);
    await assign(2);
    // No terrain is imported in the test database: all of the polygon is unknown, none is known to be blocked.
    expect(await proposalOf()).toMatchObject({ blockedShare: 0, unknownShare: 1 });
  });

  it('leaves out the ground already searched and says how much it is (#1049)', async () => {
    const first = await assign(1);
    const whole = await proposalOf({ spacingMeters: 20 });
    expect(whole.coveredShare).toBe(0);
    const [{ origin } = { origin: null }] = await ctx.db
      .select({ origin: asGeoJson(polygons.gridOrigin) })
      .from(polygons)
      .where(eq(polygons.id, polygonId));
    const grid = originOf(AREA, origin);
    const west = cellsOfPolygon(grid, AREA).filter((cell) => cell.q < 0);
    const now = new Date();
    await ctx.db
      .insert(polygonCells)
      .values(west.map((cell) => ({ polygonId, ...cell, participationId: first, firstAt: now, lastAt: now })));
    const left = await proposalOf({ spacingMeters: 20 });
    expect(left.coveredShare).toBeGreaterThan(0.2);
    const length = (p: ScanRoutesProposal) => p.routes.reduce((sum, r) => sum + r.lengthMeters, 0);
    expect(length(left)).toBeLessThan(length(whole));
  });

  it('gives a single searcher the whole polygon as one route', async () => {
    await assign(1);
    const proposal = await proposalOf({ spacingMeters: 20 });
    expect(proposal.routes).toHaveLength(1);
    expect((await save({ spacingMeters: 20, routes: proposal.routes })).statusCode).toBe(200);
  });

  it('needs a searcher in the polygon', async () => {
    const res = await propose();
    expect(res.statusCode).toBe(409);
    expect(errorCode(res)).toBe('TOO_FEW_SEARCHERS');
  });

  it('saves the approved routes, with searchers swapped, and sends each searcher only their own', async () => {
    const user = await signInSearcher(ctx);
    const first = await assign(1, user.searcherId);
    const second = await assign(2);
    const proposal = await proposalOf({ spacingMeters: 20 });
    const [a, b] = proposal.routes;
    if (!a || !b) throw new Error('two routes expected');
    const swapped = [
      { ...a, participantId: second },
      { ...b, participantId: first },
    ];

    const res = await save({ spacingMeters: 20, routes: swapped });
    expect(res.statusCode).toBe(200);
    const saved = PolygonScanRoutes.parse(res.json());
    expect(saved).toMatchObject({ polygonId, spacingMeters: 20, stale: false });
    expect(saved.approvedAt).not.toBeNull();
    expect(saved.routes.map((r) => r.participantId).sort()).toEqual([first, second].sort());
    expect(PolygonScanRoutes.parse((await commander({ method: 'GET', url: base() })).json())).toEqual(saved);

    expect(published.filter((e) => e.type === 'scan-routes.saved')).toHaveLength(1);
    const assigned = published.filter((e) => e.type === 'scan-route.assigned');
    expect(assigned).toHaveLength(2);
    expect(assigned.find((e) => e.route.participantId === first)).toMatchObject({
      searcherId: user.searcherId,
      polygonId,
      route: { route: b.route },
    });

    // A new approval replaces the earlier one.
    await save({ spacingMeters: 20, routes: proposal.routes });
    const again = PolygonScanRoutes.parse((await commander({ method: 'GET', url: base() })).json());
    expect(again.routes).toHaveLength(2);
    expect(again.routes.find((r) => r.participantId === first)?.route).toEqual(a.route);
  });

  it('does not change the task of an Offline searcher (decision 86)', async () => {
    const online = await assign(1);
    const offline = await addParticipant(ctx.db, { missionId, callsign: 2, polygonId });
    const proposal = await proposalOf({ spacingMeters: 20 });
    expect(proposal.routes.map((r) => r.participantId)).toEqual([online, offline]);
    const res = await save({ spacingMeters: 20, routes: proposal.routes });
    expect(res.statusCode).toBe(409);
    expect(errorCode(res)).toBe('SEARCHER_OFFLINE');
    expect(ApiError.parse(res.json()).error.details).toMatchObject({
      searchers: [{ participantId: offline, callsign: 2 }],
    });
    expect(PolygonScanRoutes.parse((await commander({ method: 'GET', url: base() })).json()).routes).toEqual([]);
  });

  it('refuses routes that leave a searcher out, name one from elsewhere or leave the polygon', async () => {
    const first = await assign(1);
    await assign(2);
    const proposal = await proposalOf({ spacingMeters: 20 });
    const [a, b] = proposal.routes;
    if (!a || !b) throw new Error('two routes expected');
    const outsider = await addParticipant(ctx.db, { missionId, callsign: 3, position: INSIDE });
    const away: [number, number][] = [
      [35.2, 31.8],
      [35.21, 31.8],
    ];
    for (const routes of [
      [a, { ...b, participantId: first }],
      [a, { ...b, participantId: outsider }],
      [a, { ...b, route: { type: 'MultiLineString' as const, coordinates: [away] } }],
    ]) {
      const res = await save({ spacingMeters: 20, routes });
      expect(res.statusCode).toBe(400);
      expect(errorCode(res)).toBe('VALIDATION_ERROR');
    }
  });

  it('refuses a route that crosses outside between two points inside, as over a bay of the polygon', async () => {
    // The area with a bay cut into its north side.
    const bay: Polygon = {
      type: 'Polygon',
      coordinates: [
        [
          [35.122, 31.77],
          [35.125, 31.77],
          [35.125, 31.7727],
          [35.1238, 31.7727],
          [35.1238, 31.7715],
          [35.1232, 31.7715],
          [35.1232, 31.7727],
          [35.122, 31.7727],
          [35.122, 31.77],
        ],
      ],
    };
    const changed = await commander({
      method: 'PATCH',
      url: `/api/missions/${missionId}/polygons/${polygonId}`,
      payload: { geometry: bay },
    });
    expect(changed.statusCode).toBe(200);
    await assign(1);
    await assign(2);
    const [a, b] = (await proposalOf({ spacingMeters: 20 })).routes;
    if (!a || !b) throw new Error('two routes expected');
    const across: [number, number][] = [
      [35.1225, 31.772],
      [35.1245, 31.772],
    ];
    const res = await save({
      spacingMeters: 20,
      routes: [a, { ...b, route: { type: 'MultiLineString', coordinates: [across] } }],
    });
    expect(res.statusCode).toBe(400);
    expect(errorCode(res)).toBe('VALIDATION_ERROR');
    expect((await save({ spacingMeters: 20, routes: [a, b] })).statusCode).toBe(200);
  });

  it('marks the routes stale when the boundary changes or a searcher is moved', async () => {
    await assign(1);
    const second = await assign(2);
    await save({ spacingMeters: 20, routes: (await proposalOf({ spacingMeters: 20 })).routes });

    const larger: Polygon = {
      type: 'Polygon',
      coordinates: [
        [
          [35.1215, 31.7695],
          [35.1255, 31.7695],
          [35.1255, 31.7732],
          [35.1215, 31.7732],
          [35.1215, 31.7695],
        ],
      ],
    };
    await commander({
      method: 'PATCH',
      url: `/api/missions/${missionId}/polygons/${polygonId}`,
      payload: { geometry: larger },
    });
    expect(PolygonScanRoutes.parse((await commander({ method: 'GET', url: base() })).json()).stale).toBe(true);

    await save({ spacingMeters: 20, routes: (await proposalOf({ spacingMeters: 20 })).routes });
    expect(PolygonScanRoutes.parse((await commander({ method: 'GET', url: base() })).json()).stale).toBe(false);
    const other = MissionPolygon.parse(
      (
        await commander({
          method: 'POST',
          url: `/api/missions/${missionId}/polygons`,
          payload: { name: 'רכס', geometry: larger },
        })
      ).json(),
    );
    const moved = await commander({
      method: 'PUT',
      url: `/api/missions/${missionId}/participants/${second}/assignment`,
      payload: { polygonId: other.id },
    });
    expect(moved.statusCode).toBe(200);
    expect(PolygonScanRoutes.parse((await commander({ method: 'GET', url: base() })).json()).stale).toBe(true);
  });

  it('is for the commander of the mission only, and only while it is active', async () => {
    await assign(1);
    await assign(2);
    const user = await signInSearcher(ctx);
    await addParticipant(ctx.db, { missionId, callsign: 5, searcherId: user.searcherId });
    const searcher = injectAs(ctx, user);
    expect((await searcher({ method: 'POST', url: `${base()}/proposal`, payload: {} })).statusCode).toBe(403);
    expect((await searcher({ method: 'GET', url: base() })).statusCode).toBe(403);
    const other = injectAs(ctx, await signInCommander(ctx));
    expect((await other({ method: 'POST', url: `${base()}/proposal`, payload: {} })).statusCode).toBe(404);

    const proposal = await proposalOf({ spacingMeters: 20 });
    await commander({ method: 'POST', url: `/api/missions/${missionId}/pause` });
    const paused = await save({ spacingMeters: 20, routes: proposal.routes });
    expect(paused.statusCode).toBe(409);
    expect(errorCode(paused)).toBe('MISSION_NOT_ACTIVE');
    expect(errorCode(await propose())).toBe('MISSION_NOT_ACTIVE');

    await ctx.db.update(missions).set({ status: 'ended_stopped' }).where(eq(missions.id, missionId));
    for (const res of [await propose(), await save({ spacingMeters: 20, routes: proposal.routes })]) {
      expect(res.statusCode).toBe(409);
      expect(errorCode(res)).toBe('MISSION_NOT_ACTIVE');
    }
  });

  it('answers 404 for a polygon of another mission', async () => {
    const res = await commander({
      method: 'POST',
      url: `/api/missions/${missionId}/polygons/00000000-0000-4000-8000-000000000099/scan-routes/proposal`,
      payload: {},
    });
    expect(res.statusCode).toBe(404);
  });

  it('gives a searcher their own route only, marked stale after a new boundary, and none once moved (#688)', async () => {
    const user = await signInSearcher(ctx);
    const searcher = injectAs(ctx, user);
    const own = async () => {
      const res = await searcher({ method: 'GET', url: `/api/missions/${missionId}/participation/scan-route` });
      expect(res.statusCode).toBe(200);
      return OwnScanRoute.parse(res.json()).route;
    };
    const mine = await assign(1, user.searcherId);
    await assign(2);
    expect(await own()).toBeNull();

    const proposal = await proposalOf({ spacingMeters: 20 });
    await save({ spacingMeters: 20, routes: proposal.routes });
    const route = proposal.routes.find((r) => r.participantId === mine);
    expect(await own()).toEqual({ polygonId, stale: false, route });

    // Another searcher joins the polygon: the route was cut without them, and the searcher is told so.
    const newcomer = await addParticipant(ctx.db, { missionId, callsign: 3, position: INSIDE });
    published = [];
    const joined = await commander({
      method: 'PUT',
      url: `/api/missions/${missionId}/participants/${newcomer}/assignment`,
      payload: { polygonId },
    });
    expect(joined.statusCode).toBe(200);
    expect((await own())?.stale).toBe(true);
    expect(published.filter((e) => e.type === 'scan-route.stale')).toEqual([
      { type: 'scan-route.stale', missionId, searcherId: user.searcherId, polygonId },
      expect.objectContaining({ type: 'scan-route.stale', polygonId }),
    ]);
    await save({ spacingMeters: 20, routes: (await proposalOf({ spacingMeters: 20 })).routes });
    expect((await own())?.stale).toBe(false);

    const grown: Polygon = {
      type: 'Polygon',
      coordinates: [
        [
          [35.1215, 31.7695],
          [35.1255, 31.7695],
          [35.1255, 31.7732],
          [35.1215, 31.7732],
          [35.1215, 31.7695],
        ],
      ],
    };
    const patch = { method: 'PATCH' as const, url: `/api/missions/${missionId}/polygons/${polygonId}` };
    expect((await commander({ ...patch, payload: { geometry: grown } })).statusCode).toBe(200);
    expect((await own())?.stale).toBe(true);

    const other = await commander({
      method: 'POST',
      url: `/api/missions/${missionId}/polygons`,
      payload: { name: 'רכס', geometry: AREA },
    });
    const otherId = MissionPolygon.parse(other.json()).id;
    const moved = await commander({
      method: 'PUT',
      url: `/api/missions/${missionId}/participants/${mine}/assignment`,
      payload: { polygonId: otherId },
    });
    expect(moved.statusCode).toBe(200);
    expect(await own()).toBeNull();

    // The commander has no participation: the route is the searcher's.
    expect(
      (await commander({ method: 'GET', url: `/api/missions/${missionId}/participation/scan-route` })).statusCode,
    ).toBe(403);
  });

  it("tells the other searchers their routes are stale when one searcher's activity ends (#688)", async () => {
    const user = await signInSearcher(ctx);
    await assign(1, user.searcherId);
    const leaving = await assign(2);
    await save({ spacingMeters: 20, routes: (await proposalOf({ spacingMeters: 20 })).routes });
    published = [];
    const ended = await commander({ method: 'POST', url: `/api/missions/${missionId}/participants/${leaving}/end` });
    expect(ended.statusCode).toBe(200);
    expect(published.filter((e) => e.type === 'scan-route.stale')).toEqual([
      { type: 'scan-route.stale', missionId, searcherId: user.searcherId, polygonId },
    ]);
    expect(PolygonScanRoutes.parse((await commander({ method: 'GET', url: base() })).json()).stale).toBe(true);
  });

  it('starts and ends every route at the polygon edge along a trail (#670)', async () => {
    // Just north of the fixture's track along 31.644.
    const dunes: Polygon = {
      type: 'Polygon',
      coordinates: [
        [
          [34.5505, 31.6442],
          [34.5575, 31.6442],
          [34.5575, 31.646],
          [34.5505, 31.646],
          [34.5505, 31.6442],
        ],
      ],
    };
    await clearTerrain(ctx.db);
    await insertTerrainFixture(
      ctx.db,
      ASHKELON_DUNES.filter((f) => f.feature === 'trail'),
    );
    try {
      const created = await commander({
        method: 'POST',
        url: `/api/missions/${missionId}/polygons`,
        payload: { name: 'חולות', geometry: dunes },
      });
      polygonId = MissionPolygon.parse(created.json()).id;
      await assign(1);
      await assign(2);
      await assign(3);
      const proposal = await proposalOf({ spacingMeters: 20 });
      expect(proposal.routes).toHaveLength(3);
      for (const { route } of proposal.routes) {
        const first = route.coordinates[0]?.[0];
        const last = route.coordinates.at(-1)?.at(-1);
        // Within a few meters of the southern edge, at 31.6442.
        for (const end of [first, last]) expect(Math.abs((end?.[1] ?? 0) - 31.6442)).toBeLessThan(0.00005);
      }
      expect(proposal.spacingMeters).toBeLessThanOrEqual(20);
      expect(Number.isInteger(proposal.spacingMeters * 10)).toBe(true);
    } finally {
      await clearTerrain(ctx.db);
    }
  });
});
