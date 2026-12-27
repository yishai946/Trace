import { AdminMissionRef, GroundType, ProfileQuestionnaire } from '@trace/schemas';
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, injectAs, resetDb, signInAdmin, signInCommander, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';
import { loadMissionTerrain, type TerrainSources } from '../terrain/terrain.onDemand';

const constant = (pixel: number, value: number) => ({
  pixel,
  readWindow: async (_x: number, _y: number, w: number, h: number) => new Float32Array(w * h).fill(value),
});
const built: TerrainSources = {
  raster: { dem: constant(1 / 3600, 100), landCover: constant(1 / 12000, 50) },
  osm: async () => [],
};

describe('what an admin uses while opening a mission, before it exists (UC-C02)', { timeout: 120_000 }, () => {
  let ctx: TestContext;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());
  beforeEach(async () => {
    await resetDb(ctx.db);
    await ctx.db.execute(
      sql`truncate terrain_tiles, terrain_osm_chunks, terrain.roads, terrain.water restart identity`,
    );
    ctx.classifier.fail = false;
    ctx.classifier.requests.length = 0;
    ctx.classifier.answer = { hiker: 3, runner: 1 };
  });

  const [lng = 0, lat = 0] = lkp.position.coordinates;
  const ground = async (as: ReturnType<typeof injectAs>) =>
    as({ method: 'GET', url: `/api/admin/ground-type?lng=${lng}&lat=${lat}` });
  const step = (as: ReturnType<typeof injectAs>, payload: object) =>
    as({ method: 'POST', url: '/api/admin/profile-questionnaire', payload });

  it('gives the ground of a point once terrain is stored there, and nothing before', async () => {
    const admin = injectAs(ctx, await signInAdmin(ctx));
    expect(GroundType.parse((await ground(admin)).json())).toEqual({ inferred: null, reason: null });

    const commander = await signInCommander(ctx);
    const created = await admin({
      method: 'POST',
      url: '/api/admin/missions',
      payload: { name: 'מסע', rallyPoint, lkp, commanderId: commander.userId },
    });
    await loadMissionTerrain(ctx.db, built, AdminMissionRef.parse(created.json()).id, { pauseMs: 0 });
    expect(GroundType.parse((await ground(admin)).json())).toMatchObject({ inferred: 'urban' });
  });

  it('loads the terrain around a point that has none, so the ground is known before the mission exists', async () => {
    const admin = injectAs(ctx, await signInAdmin(ctx));
    ctx.deps.terrainSources = built;
    try {
      expect(GroundType.parse((await ground(admin)).json())).toMatchObject({ inferred: 'urban' });
      const [tiles] = await ctx.db.execute<{ n: string }>(sql`select count(*) as n from terrain_tiles`);
      expect(Number(tiles?.n)).toBeGreaterThan(0);
    } finally {
      ctx.deps.terrainSources = undefined;
    }
  });

  it('refuses a commander and a request without a point, on both routes', async () => {
    const commander = injectAs(ctx, await signInCommander(ctx));
    expect((await ground(commander)).statusCode).toBe(403);
    expect((await step(commander, { answers: [] })).statusCode).toBe(403);
    const admin = injectAs(ctx, await signInAdmin(ctx));
    expect((await admin({ method: 'GET', url: '/api/admin/ground-type?lng=x' })).statusCode).toBe(400);
  });

  it('runs the questionnaire with the answers and the age answer only, and records nothing', async () => {
    const admin = injectAs(ctx, await signInAdmin(ctx));
    const res = await step(admin, { age: 34, answers: [{ questionId: 'activity', optionId: 'hike' }] });
    expect(res.statusCode).toBe(200);
    const body = ProfileQuestionnaire.parse(res.json());
    expect(body.categories[0]).toEqual({ value: 'hiker', probability: 0.75 });
    expect(body.next?.id).not.toBe('age');
    const [request] = ctx.classifier.requests;
    expect(request?.answers.map((a) => a.questionId)).toEqual(['age', 'activity']);
    expect(request?.text).toContain('טיול רגלי');
  });

  it('judges nothing without answers, and says 503 when the classifier is down', async () => {
    const admin = injectAs(ctx, await signInAdmin(ctx));
    const first = ProfileQuestionnaire.parse((await step(admin, {})).json());
    expect(first).toMatchObject({ categories: [], judged: false });
    expect(first.next?.id).toBe('activity');
    expect(ctx.classifier.requests).toHaveLength(0);
    ctx.classifier.fail = true;
    const down = await step(admin, { answers: [{ questionId: 'activity', optionId: 'hike' }] });
    expect(down.statusCode).toBe(503);
  });
});
