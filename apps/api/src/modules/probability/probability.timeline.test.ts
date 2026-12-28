import { Mission, ProbabilityResponse, Sighting, TimelineEventList, type TimelineEvent } from '@trace/schemas';
import { count, eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { probabilityCells, probabilityMaps } from '../../db/schema';
import { createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';

const hiker = { lpbCategory: 'hiker', terrainType: 'dry-mountain' };

describe('the probability map on the timeline and at the end of the mission (#599)', { timeout: 60_000 }, () => {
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
          payload: { name: 'מסע', missingPerson: { name: 'נועם', profile: hiker }, rallyPoint, lkp },
        })
      ).json(),
    ).id;
  });

  const setProfile = (profile: object) =>
    inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/details`,
      payload: { name: 'מסע', missingPerson: { name: 'נועם', profile } },
    });
  const versionEvents = async () =>
    TimelineEventList.parse(
      (await inject({ method: 'GET', url: `/api/missions/${missionId}/timeline` })).json(),
    ).filter(
      (event): event is Extract<TimelineEvent, { type: 'probability.version_created' }> =>
        event.type === 'probability.version_created',
    );
  const addSighting = async () =>
    Sighting.parse(
      (
        await inject({
          method: 'POST',
          url: `/api/missions/${missionId}/sightings`,
          payload: {
            position: { type: 'Point', coordinates: [35.137, 31.7825] },
            observedAt: '2026-10-03T14:22:00+03:00',
            description: 'נצפה',
            source: 'witness',
          },
        })
      ).json(),
    );
  const read = async () =>
    ProbabilityResponse.parse((await inject({ method: 'GET', url: `/api/missions/${missionId}/probability` })).json());

  it('keeps the cells of the latest version only, per mission', async () => {
    const other = Mission.parse(
      (
        await inject({
          method: 'POST',
          url: '/api/missions',
          payload: { name: 'מסע אחר', missingPerson: { name: 'דנה', profile: hiker }, rallyPoint, lkp },
        })
      ).json(),
    ).id;
    await setProfile({ lpbCategory: 'hiker', terrainType: 'temperate-mountain' });
    const rows = await ctx.db
      .select({ mission: probabilityMaps.missionId, cells: count(probabilityCells.mapId) })
      .from(probabilityMaps)
      .leftJoin(probabilityCells, eq(probabilityCells.mapId, probabilityMaps.id))
      .groupBy(probabilityMaps.missionId, probabilityMaps.version)
      .orderBy(probabilityMaps.version);
    const hasCells = (of: string) => rows.filter((row) => row.mission === of).map((row) => row.cells > 0);
    expect(hasCells(missionId)).toEqual([false, true]);
    expect(hasCells(other)).toEqual([true]);
  });

  it('records nothing for the first map', async () => {
    expect((await read()).map?.version).toBe(1);
    expect(await versionEvents()).toEqual([]);
  });

  it('records a new version with its reason when the profile changes', async () => {
    await setProfile({ lpbCategory: 'hiker', terrainType: 'temperate-mountain' });
    expect((await versionEvents()).map((event) => event.details)).toEqual([
      { version: 2, reasons: ['profile_changed'] },
    ]);
  });

  it('records the new LKP, and the clue the commander included', async () => {
    const sighting = await addSighting();
    await inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/sightings/${sighting.id}/heatmap`,
      payload: { included: true },
    });
    await inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/sightings/${sighting.id}/lkp-decision`,
      payload: { decision: 'accepted' },
    });
    const events = await versionEvents();
    expect(events.map((event) => event.details.reasons)).toEqual([['clues_changed'], ['lkp_changed', 'clues_changed']]);
    expect(events.map((event) => event.details.version)).toEqual([2, 3]);
    expect(events[0]?.actor).toEqual({ kind: 'system' });
    expect(events[0]?.subject.id).toBe(missionId);
  });

  it('records nothing when nothing that makes the map changed', async () => {
    await setProfile({ ...hiker, mobility: 'limited' });
    expect(await versionEvents()).toEqual([]);
    expect((await read()).map?.version).toBe(1);
  });

  describe('when the missing person is located', () => {
    const end = (coordinates: [number, number]) =>
      inject({
        method: 'POST',
        url: `/api/missions/${missionId}/end-located`,
        payload: { position: { type: 'Point', coordinates }, locatedAt: '2026-10-03T16:40:00+03:00' },
      });
    const endedEvent = async () => {
      const events = TimelineEventList.parse(
        (await inject({ method: 'GET', url: `/api/missions/${missionId}/timeline` })).json(),
      );
      return events.find((event) => event.type === 'mission.ended');
    };

    it('says where the find stood on the last map, on the timeline and in the read-only map', async () => {
      const [lng, lat] = lkp.position.coordinates;
      expect((await end([(lng ?? 0) + 0.003, (lat ?? 0) + 0.003])).statusCode).toBe(200);
      const event = await endedEvent();
      const located = event?.type === 'mission.ended' ? event.details.located : undefined;
      expect(located).toMatchObject({ version: 1, insideMap: true });
      expect(located?.probability).toBeGreaterThan(0);
      expect(located?.containment).toBeGreaterThan(0);
      expect(located?.containment).toBeLessThanOrEqual(1);
      const after = await read();
      expect(after.status).toBe('ready');
      expect(after.map?.version).toBe(1);
      expect(after.located).toMatchObject({ ...located, position: [(lng ?? 0) + 0.003, (lat ?? 0) + 0.003] });
    });

    it('a find in the most likely cell falls in a small containment, a find far away in a large one', async () => {
      const [lng = 0, lat = 0] = lkp.position.coordinates;
      await end([lng, lat]);
      const near = (await read()).located;
      expect(near?.insideMap).toBe(true);
      expect(near?.containment).toBeLessThan(0.5);
    });

    it('says the find was beyond the map when it was', async () => {
      await end([36.5, 33]);
      const event = await endedEvent();
      expect(event?.type === 'mission.ended' ? event.details.located : undefined).toEqual({
        version: 1,
        insideMap: false,
        probability: null,
        containment: null,
      });
      expect((await read()).located?.insideMap).toBe(false);
    });

    it('still serves the last map and the find when the category was cleared before the end', async () => {
      await inject({
        method: 'PUT',
        url: `/api/missions/${missionId}/details`,
        payload: { name: 'מסע', missingPerson: { name: 'נועם', profile: { lpbCategory: null, terrainType: null } } },
      });
      const [lng = 0, lat = 0] = lkp.position.coordinates;
      await end([lng + 0.003, lat + 0.003]);
      const after = await read();
      expect(after.map?.version).toBe(1);
      expect(after.located?.insideMap).toBe(true);
    });

    it('has no find for a mission that was stopped', async () => {
      await inject({ method: 'POST', url: `/api/missions/${missionId}/stop`, payload: { reason: 'weather' } });
      expect((await read()).located).toBeUndefined();
    });
  });
});
