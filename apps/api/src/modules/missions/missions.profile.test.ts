import { ApiError, Mission, TimelineEventList } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { missions } from '../../db/schema';
import {
  createTestApp,
  injectAs,
  resetDb,
  signInCommander,
  signInSearcher,
  type TestContext,
  type TestUser,
} from '../../testing';
import { lkp, rallyPoint } from './fixtures';

describe('behavioural profile of the missing person (UC-C21)', () => {
  let ctx: TestContext;
  let commander: TestUser;
  let inject: ReturnType<typeof injectAs>;
  let missionId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.db);
    commander = await signInCommander(ctx);
    inject = injectAs(ctx, commander);
    const created = await inject({
      method: 'POST',
      url: '/api/missions',
      payload: { name: 'מסע', missingPerson: { name: 'נועם' }, rallyPoint, lkp },
    });
    missionId = Mission.parse(created.json()).id;
  });
  afterAll(() => ctx.close());

  const profile = {
    lpbCategory: 'hiker',
    terrainType: 'dry-mountain',
    mobility: 'full',
    destination: 'המעיין',
    destinationPosition: [35.2, 31.7],
    travelDirection: 'ne',
  };
  const edit = (patch: object, as = inject, id = missionId) =>
    as({
      method: 'PUT',
      url: `/api/missions/${id}/details`,
      payload: { name: 'מסע', missingPerson: { name: 'נועם', profile: patch } },
    });
  const current = async () =>
    Mission.parse((await inject({ method: 'GET', url: `/api/missions/${missionId}` })).json());
  const changes = async () => {
    const res = await inject({ method: 'GET', url: `/api/missions/${missionId}/timeline` });
    return TimelineEventList.parse(res.json()).filter((event) => event.type === 'mission.profile_changed');
  };

  it('creates a mission without a profile, every value empty', async () => {
    expect((await current()).missingPerson.profile).toEqual({
      lpbCategory: null,
      terrainType: null,
      mobility: null,
      destination: null,
      destinationPosition: null,
      travelDirection: null,
    });
    expect(await changes()).toHaveLength(0);
  });

  it('keeps the destination position, records a move of it on the Timeline and clears it (#945)', async () => {
    await edit(profile);
    expect((await current()).missingPerson.profile.destinationPosition).toEqual([35.2, 31.7]);
    await edit({ ...profile, destinationPosition: [35.3, 31.7] });
    expect((await changes()).at(-1)?.details).toMatchObject({ fields: ['destinationPosition'] });
    await edit({ ...profile, destinationPosition: [35.3, 31.7] });
    expect(await changes()).toHaveLength(2);
    await edit({ ...profile, destinationPosition: null });
    expect((await current()).missingPerson.profile.destinationPosition).toBeNull();
  });

  it('refuses a destination position outside the globe', async () => {
    const res = await edit({ ...profile, destinationPosition: [200, 31.7] });
    expect(res.statusCode).toBe(400);
  });

  it('creates a mission with a profile', async () => {
    const res = await inject({
      method: 'POST',
      url: '/api/missions',
      payload: { name: 'מסע 2', missingPerson: { profile }, rallyPoint, lkp },
    });
    expect(res.statusCode).toBe(201);
    const created = Mission.parse(res.json());
    expect(created.missingPerson.profile).toEqual(profile);
    const timeline = await inject({ method: 'GET', url: `/api/missions/${created.id}/timeline` });
    expect(TimelineEventList.parse(timeline.json()).map((event) => event.type)).toContain('mission.profile_changed');
  });

  it('saves the profile, returns it and records the change on the Timeline', async () => {
    const res = await edit(profile);
    expect(res.statusCode).toBe(200);
    expect(Mission.parse(res.json()).missingPerson.profile).toEqual(profile);
    expect((await current()).missingPerson.profile).toEqual(profile);
    const [event] = await changes();
    expect(event?.type === 'mission.profile_changed' && event.details.fields).toEqual([
      'lpbCategory',
      'terrainType',
      'mobility',
      'destination',
      'destinationPosition',
      'travelDirection',
    ]);
  });

  it('does not push or record a details change for a profile-only save, even when asked to notify', async () => {
    const saved = await inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/details`,
      payload: { name: 'מסע', missingPerson: { name: 'נועם', profile }, notifySearchers: true },
    });
    expect(saved.statusCode).toBe(200);
    const timeline = await inject({ method: 'GET', url: `/api/missions/${missionId}/timeline` });
    const types = TimelineEventList.parse(timeline.json()).map((event) => event.type);
    expect(types).toContain('mission.profile_changed');
    expect(types).not.toContain('mission.details_changed');
  });

  it('records only what changed, and nothing when nothing changed', async () => {
    await edit(profile);
    await edit({ ...profile, mobility: 'limited' });
    await edit({ ...profile, mobility: 'limited' });
    const events = await changes();
    expect(events).toHaveLength(2);
    expect(events[1]?.type === 'mission.profile_changed' && events[1].details.fields).toEqual(['mobility']);
  });

  it('saves "unknown" as an empty category', async () => {
    await edit(profile);
    const res = await edit({ ...profile, lpbCategory: null });
    expect(Mission.parse(res.json()).missingPerson.profile.lpbCategory).toBeNull();
  });

  it.each([
    ['a category that is not in the book', { lpbCategory: 'astronaut' }],
    ['an unknown terrain type', { terrainType: 'swamp' }],
    ['an unknown direction', { travelDirection: 'up' }],
    ['a destination over 200 characters', { destination: 'א'.repeat(201) }],
  ])('rejects %s with 400 and keeps the profile', async (_name, patch) => {
    await edit(profile);
    const res = await edit(patch);
    expect(res.statusCode).toBe(400);
    expect(ApiError.parse(res.json()).error.code).toBe('VALIDATION_ERROR');
    expect((await current()).missingPerson.profile).toEqual(profile);
  });

  it('keeps and shows the profile of an ended mission, but does not change it', async () => {
    await edit(profile);
    await ctx.db.update(missions).set({ status: 'ended_stopped' }).where(eq(missions.id, missionId));
    expect((await current()).missingPerson.profile).toEqual(profile);
    expect((await edit({ ...profile, mobility: 'limited' })).statusCode).toBe(409);
    expect((await current()).missingPerson.profile).toEqual(profile);
  });

  it("lets only the mission's commander change it", async () => {
    const searcher = await signInSearcher(ctx);
    const other = await signInCommander(ctx);
    expect((await edit(profile, injectAs(ctx, searcher))).statusCode).toBe(404);
    expect((await edit(profile, injectAs(ctx, other))).statusCode).toBe(404);
    expect((await current()).missingPerson.profile.lpbCategory).toBeNull();
  });
});
