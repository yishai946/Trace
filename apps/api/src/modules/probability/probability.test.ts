import { ApiError, Mission, ProbabilityBasisResponse, ProbabilityResponse } from '@trace/schemas';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq, sql } from 'drizzle-orm';
import { probabilityMaps } from '../../db/schema';
import { createTestApp, injectAs, resetDb, signInCommander, signInSearcher, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';

describe('the probability map of a mission (UC-S05)', { timeout: 30_000 }, () => {
  let ctx: TestContext;
  let inject: ReturnType<typeof injectAs>;
  let missionId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());
  beforeEach(async () => {
    await resetDb(ctx.db);
    inject = injectAs(ctx, await signInCommander(ctx));
    const created = await inject({
      method: 'POST',
      url: '/api/missions',
      payload: { name: 'מסע', missingPerson: { name: 'נועם' }, rallyPoint, lkp },
    });
    missionId = Mission.parse(created.json()).id;
  });

  const setProfile = (profile: object) =>
    inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/details`,
      payload: { name: 'מסע', missingPerson: { name: 'נועם', profile } },
    });
  const read = async () => {
    const res = await inject({ method: 'GET', url: `/api/missions/${missionId}/probability` });
    expect(res.statusCode).toBe(200);
    return ProbabilityResponse.parse(res.json());
  };
  const moveLkp = async (coordinates: [number, number]) => {
    const added = await inject({
      method: 'POST',
      url: `/api/missions/${missionId}/sightings`,
      payload: {
        position: { type: 'Point', coordinates },
        observedAt: '2026-10-03T14:22:00+03:00',
        description: 'נצפה',
        source: 'witness',
      },
    });
    const sighting = added.json<{ id: string }>();
    const res = await inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/sightings/${sighting.id}/lkp-decision`,
      payload: { decision: 'accepted' },
    });
    expect(res.statusCode).toBe(200);
  };

  it('says what is missing instead of making a map when the mission has no category', async () => {
    expect(await read()).toEqual({ status: 'missing_input', missing: ['category'], terrain: 'pending', map: null });
  });

  it('is calculated once the category is set, and shows that the terrain data is missing', async () => {
    await setProfile({ lpbCategory: 'hiker', terrainType: 'dry-mountain' });
    const response = await read();
    expect(response.status).toBe('ready');
    expect(response.terrain).toBe('pending');
    expect(response.map).toMatchObject({ version: 1, terrain: 'missing', origin: lkp.position.coordinates });
  });

  it('holds all of the probability: the cells and the rest of the world add up to one', async () => {
    await setProfile({ lpbCategory: 'hiker', terrainType: 'dry-mountain' });
    const map = (await read()).map;
    if (!map) throw new Error('no map');
    const total = map.cells.reduce((sum, cell) => sum + cell.p, 0) + map.rowProbability;
    expect(total).toBeCloseTo(1, 3);
    expect(map.cells.length).toBeGreaterThan(100);
  });

  it('gives each cell the probability it first had, apart from the current one', async () => {
    await setProfile({ lpbCategory: 'hiker', terrainType: 'dry-mountain' });
    const map = (await read()).map;
    if (!map) throw new Error('no map');
    const initial = map.cells.reduce((sum, cell) => sum + cell.pInitial, 0);
    expect(initial).toBeGreaterThan(0.5);
    expect(initial).toBeLessThanOrEqual(1 + 1e-9);
  });

  it('gives containment sets made of the strongest cells that hold the level', async () => {
    await setProfile({ lpbCategory: 'hiker', terrainType: 'dry-mountain' });
    const map = (await read()).map;
    if (!map) throw new Error('no map');
    const sorted = [...map.cells].sort((a, b) => b.p - a.p);
    const reached = map.containment.filter((c) => c.minProbability !== null);
    expect(reached.length).toBeGreaterThan(0);
    for (const { level, cells } of reached) {
      const held = sorted.slice(0, cells).reduce((sum, cell) => sum + cell.p, 0);
      expect(held).toBeGreaterThanOrEqual(level - 1e-6);
      if (cells > 1) expect(sorted.slice(0, cells - 1).reduce((sum, cell) => sum + cell.p, 0)).toBeLessThan(level);
    }
    // A level the cells cannot reach (the rest of the world is larger than what is left) says so.
    for (const { level, minProbability } of map.containment) {
      if (minProbability === null) expect(1 - map.rowProbability).toBeLessThan(level);
    }
  });

  it('is made again, as a new version, when a new LKP is accepted', async () => {
    await setProfile({ lpbCategory: 'hiker', terrainType: 'dry-mountain' });
    await moveLkp([35.15, 31.8]);
    const response = await read();
    expect(response.map).toMatchObject({ version: 2, origin: [35.15, 31.8] });
  });

  it('is not made again when nothing it depends on changed', async () => {
    await setProfile({ lpbCategory: 'hiker', terrainType: 'dry-mountain' });
    await setProfile({ lpbCategory: 'hiker', terrainType: 'dry-mountain', mobility: 'limited' });
    expect((await read()).map?.version).toBe(1);
  });

  it('is made again when the category changes, and its basis names the book table', async () => {
    await setProfile({ lpbCategory: 'hiker', terrainType: 'dry-mountain' });
    await setProfile({ lpbCategory: 'dementia', terrainType: 'dry-mountain' });
    const response = await read();
    expect(response.map?.version).toBe(2);
    const basis = ProbabilityBasisResponse.parse(
      (await inject({ method: 'GET', url: `/api/missions/${missionId}/probability/basis` })).json(),
    );
    expect(basis.basis?.category).toBe('dementia');
    expect(basis.basis.distance).toMatchObject({ selection: expect.any(String), israelFit: expect.any(String) });
  });

  it('is made again when the direction of travel changes, and its basis says the book table shaped it (#944)', async () => {
    await setProfile({ lpbCategory: 'hiker', terrainType: 'temperate-mountain' });
    await setProfile({ lpbCategory: 'hiker', terrainType: 'temperate-mountain', travelDirection: 'e' });
    expect((await read()).map?.version).toBe(2);
    const basis = ProbabilityBasisResponse.parse(
      (await inject({ method: 'GET', url: `/api/missions/${missionId}/probability/basis` })).json(),
    );
    expect(basis.basis.direction).toMatchObject({ source: 'travel_direction', bearingDegrees: 90, selection: 'exact' });
    await setProfile({
      lpbCategory: 'hiker',
      terrainType: 'temperate-mountain',
      travelDirection: 'e',
      destination: 'x',
    });
    expect((await read()).map?.version).toBe(2);
  });

  it('shapes the map by the line to a destination that has a location, and says it is our derivation (#945)', async () => {
    const base = { lpbCategory: 'hiker', terrainType: 'temperate-mountain' };
    await setProfile(base);
    await setProfile({ ...base, destination: 'המעיין', destinationPosition: [35.4, lkp.position.coordinates[1]] });
    expect((await read()).map?.version).toBe(2);
    const basisOf = async () =>
      ProbabilityBasisResponse.parse(
        (await inject({ method: 'GET', url: `/api/missions/${missionId}/probability/basis` })).json(),
      ).basis.direction;
    expect(await basisOf()).toMatchObject({ source: 'destination', table: { cases: expect.any(Number) } });
    // The commander's own direction wins over the destination.
    await setProfile({ ...base, destination: 'המעיין', destinationPosition: [35.4, 31.8], travelDirection: 'w' });
    expect(await basisOf()).toMatchObject({ source: 'travel_direction', bearingDegrees: 270 });
    // A destination with no location is information only.
    await setProfile({ ...base, destination: 'המעיין' });
    expect(await basisOf()).toBeNull();
  });

  it('reads the basis of a map made before directions were kept as having none', async () => {
    await setProfile({ lpbCategory: 'hiker', terrainType: 'dry-mountain' });
    await ctx.db
      .update(probabilityMaps)
      .set({ basis: sql`${probabilityMaps.basis} - 'direction'` })
      .where(eq(probabilityMaps.missionId, missionId));
    const response = await inject({ method: 'GET', url: `/api/missions/${missionId}/probability/basis` });
    expect(ProbabilityBasisResponse.parse(response.json()).basis.direction).toBeNull();
  });

  it('reads the basis of a map made before clues were kept as having none', async () => {
    await setProfile({ lpbCategory: 'hiker', terrainType: 'dry-mountain' });
    await ctx.db
      .update(probabilityMaps)
      .set({ basis: sql`${probabilityMaps.basis} - 'clues'` })
      .where(eq(probabilityMaps.missionId, missionId));
    const response = await inject({ method: 'GET', url: `/api/missions/${missionId}/probability/basis` });
    expect(response.statusCode).toBe(200);
    expect(ProbabilityBasisResponse.parse(response.json()).basis.clues).toEqual([]);
  });

  it('hides the mission from a commander of another mission and from a searcher', async () => {
    const other = injectAs(ctx, await signInCommander(ctx));
    const forbidden = await other({ method: 'GET', url: `/api/missions/${missionId}/probability` });
    expect(forbidden.statusCode).toBe(404);
    expect(ApiError.safeParse(forbidden.json()).success).toBe(true);
    const searcher = injectAs(ctx, await signInSearcher(ctx));
    expect((await searcher({ method: 'GET', url: `/api/missions/${missionId}/probability` })).statusCode).toBe(404);
  });
});
