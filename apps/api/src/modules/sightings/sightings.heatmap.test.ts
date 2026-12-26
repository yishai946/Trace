import {
  ApiError,
  Mission,
  ProbabilityBasisResponse,
  ProbabilityResponse,
  Sighting,
  TimelineEventList,
} from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { missions } from '../../db/schema';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, injectAs, resetDb, signInCommander, signInSearcher, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';

describe('a clue in the heat map (UC-C29)', { timeout: 30_000 }, () => {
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
    missionId = Mission.parse(
      (
        await inject({
          method: 'POST',
          url: '/api/missions',
          payload: {
            name: 'מסע',
            missingPerson: { name: 'נועם', profile: { lpbCategory: 'hiker', terrainType: 'dry-mountain' } },
            rallyPoint,
            lkp,
          },
        })
      ).json(),
    ).id;
    await inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/details`,
      payload: {
        name: 'מסע',
        missingPerson: { name: 'נועם', profile: { lpbCategory: 'hiker', terrainType: 'dry-mountain' } },
      },
    });
  });

  // 1.5 km north of the LKP: well inside the map of a hiker.
  const NEAR: [number, number] = [35.137, 31.7825];
  const addSighting = async (source: 'self' | 'witness' = 'witness', coordinates: [number, number] = NEAR) =>
    Sighting.parse(
      (
        await inject({
          method: 'POST',
          url: `/api/missions/${missionId}/sightings`,
          payload: {
            position: { type: 'Point', coordinates },
            observedAt: '2026-10-03T14:22:00+03:00',
            description: 'נצפה',
            source,
          },
        })
      ).json(),
    );
  const include = (sightingId: string, included: boolean, as = inject) =>
    as({ method: 'PUT', url: `/api/missions/${missionId}/sightings/${sightingId}/heatmap`, payload: { included } });
  const read = async () =>
    ProbabilityResponse.parse((await inject({ method: 'GET', url: `/api/missions/${missionId}/probability` })).json());
  const massNear = (map: Awaited<ReturnType<typeof read>>['map'], radiusCells = 3) => {
    if (!map) throw new Error('no map');
    return map.cells.filter((c) => c.q * c.q + c.r * c.r < radiusCells * radiusCells).reduce((s, c) => s + c.p, 0);
  };

  it('starts as not included, and says so in the list', async () => {
    const sighting = await addSighting();
    expect(sighting.inHeatmap).toBe(false);
  });

  it('makes a new version that raises the probability around the clue and keeps the total at 1', async () => {
    const sighting = await addSighting();
    const before = (await read()).map;
    const res = await include(sighting.id, true);
    expect(res.statusCode).toBe(200);
    expect(Sighting.parse(res.json()).inHeatmap).toBe(true);
    const after = (await read()).map;
    if (!before || !after) throw new Error('no map');
    expect(after.version).toBe(before.version + 1);
    const total = after.cells.reduce((s, c) => s + c.p, 0) + after.rowProbability;
    expect(total).toBeCloseTo(1, 6);
    const beforeByKey = new Map(before.cells.map((c) => [`${c.q},${c.r}`, c.p]));
    const raised = after.cells.filter((c) => c.p > (beforeByKey.get(`${c.q},${c.r}`) ?? 0) * 1.05);
    expect(raised.length).toBeGreaterThan(0);
    expect(after.rowProbability).toBeLessThan(before.rowProbability);
  });

  it('takes the clue out again: the map goes back to what it was', async () => {
    const sighting = await addSighting();
    const before = (await read()).map;
    await include(sighting.id, true);
    await include(sighting.id, false);
    const after = (await read()).map;
    if (!before || !after) throw new Error('no map');
    expect(after.version).toBe(before.version + 2);
    expect(after.rowProbability).toBeCloseTo(before.rowProbability, 9);
    expect(massNear(after, 40)).toBeCloseTo(massNear(before, 40), 9);
  });

  it('does nothing when the clue already is in the state asked for', async () => {
    const sighting = await addSighting();
    await include(sighting.id, true);
    const version = (await read()).map?.version;
    expect((await include(sighting.id, true)).statusCode).toBe(200);
    expect((await read()).map?.version).toBe(version);
  });

  it('records the inclusion and the removal on the timeline, and nothing for a repeat', async () => {
    const sighting = await addSighting('self');
    await include(sighting.id, true);
    await include(sighting.id, true);
    await include(sighting.id, false);
    const events = TimelineEventList.parse(
      (await inject({ method: 'GET', url: `/api/missions/${missionId}/timeline` })).json(),
    ).filter((e) => e.type === 'sighting.heatmap_changed');
    expect(events.map((e) => e.details)).toEqual([
      { included: true, source: 'self' },
      { included: false, source: 'self' },
    ]);
    expect(events[0]?.subject.id).toBe(sighting.id);
    expect(events[0]?.actor.kind).toBe('commander');
  });

  it('gives an eyewitness a weaker clue than the reporter who saw the person themself', async () => {
    const own = await addSighting('self');
    await include(own.id, true);
    const withOwn = (await read()).map;
    await include(own.id, false);
    const witness = await addSighting('witness');
    await include(witness.id, true);
    const withWitness = (await read()).map;
    expect(withOwn?.rowProbability).toBeLessThan(withWitness?.rowProbability ?? 0);
  });

  it('records the clue in the basis as our own estimate', async () => {
    const sighting = await addSighting('witness');
    await include(sighting.id, true);
    const basis = ProbabilityBasisResponse.parse(
      (await inject({ method: 'GET', url: `/api/missions/${missionId}/probability/basis` })).json(),
    ).basis;
    expect(basis.clues).toEqual([
      expect.objectContaining({ sightingId: sighting.id, source: 'witness', origin: 'estimate', applied: true }),
    ]);
  });

  it('ignores a clue beyond the edge of the map, and says it was not applied', async () => {
    const sighting = await addSighting('witness', [36.5, 33]);
    const before = (await read()).map;
    await include(sighting.id, true);
    const after = (await read()).map;
    expect(after?.rowProbability).toBeCloseTo(before?.rowProbability ?? 0, 9);
    const basis = ProbabilityBasisResponse.parse(
      (await inject({ method: 'GET', url: `/api/missions/${missionId}/probability/basis` })).json(),
    ).basis;
    expect(basis.clues[0]?.applied).toBe(false);
  });

  it('refuses the sighting that became the LKP', async () => {
    const sighting = await addSighting();
    await inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/sightings/${sighting.id}/lkp-decision`,
      payload: { decision: 'accepted' },
    });
    const res = await include(sighting.id, true);
    expect(res.statusCode).toBe(409);
    expect(ApiError.parse(res.json()).error.code).toBe('SIGHTING_IS_LKP');
  });

  it('drops the clue when it becomes the LKP', async () => {
    const sighting = await addSighting();
    await include(sighting.id, true);
    await inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/sightings/${sighting.id}/lkp-decision`,
      payload: { decision: 'accepted' },
    });
    const listed = Sighting.array().parse(
      (await inject({ method: 'GET', url: `/api/missions/${missionId}/sightings` })).json(),
    );
    expect(listed[0]?.inHeatmap).toBe(false);
    const basis = ProbabilityBasisResponse.parse(
      (await inject({ method: 'GET', url: `/api/missions/${missionId}/probability/basis` })).json(),
    ).basis;
    expect(basis.clues).toEqual([]);
  });

  it('is for the commander of the mission only', async () => {
    const sighting = await addSighting();
    const searcher = injectAs(ctx, await signInSearcher(ctx));
    expect((await include(sighting.id, true, searcher)).statusCode).toBe(404);
    const other = injectAs(ctx, await signInCommander(ctx));
    expect((await include(sighting.id, true, other)).statusCode).toBe(404);
  });

  it('is refused once the mission has ended', async () => {
    const sighting = await addSighting();
    await ctx.db.update(missions).set({ status: 'ended_stopped' }).where(eq(missions.id, missionId));
    const res = await include(sighting.id, true);
    expect(res.statusCode).toBe(409);
    expect(ApiError.parse(res.json()).error.code).toBe('MISSION_ENDED');
  });
});
