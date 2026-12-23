import { ApiError, Mission, ParticipantList, SearcherFieldProfile, type MissionEvent } from '@trace/schemas';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  addParticipant,
  createTestApp,
  injectAs,
  resetDb,
  signInCommander,
  signInSearcher,
  type TestContext,
} from '../../testing';

const URL = '/api/searchers/me/profile';

const filled = {
  fitness: 'high',
  experience: 'rescue_unit',
  skills: ['navigation', 'first_aid'],
  equipment: ['flashlight', 'radio'],
  organization: '  יחידת חילוץ גליל  ',
  links: ['https://example.org/unit'],
  note: 'מכיר את ואדי עמוד',
};

const errorCode = (res: { json: () => unknown }) => ApiError.parse(res.json()).error.code;

describe('searcher profile (UC-F18)', () => {
  let ctx: TestContext;
  let published: MissionEvent[];

  beforeAll(async () => {
    ctx = await createTestApp();
    const publish = ctx.realtime.publish.bind(ctx.realtime);
    ctx.realtime.publish = (event, options) => {
      published.push(event);
      publish(event, options);
    };
  });
  beforeEach(async () => {
    await resetDb(ctx.db);
    published = [];
  });
  afterAll(() => ctx.close());

  async function createMission(commander: ReturnType<typeof injectAs>) {
    const res = await commander({
      method: 'POST',
      url: '/api/missions',
      payload: {
        name: 'מסע',
        rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
        lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T13:05:00+03:00' },
      },
    });
    return Mission.parse(res.json());
  }

  it('is empty before the searcher fills in anything, so joining needs nothing more', async () => {
    const searcher = injectAs(ctx, await signInSearcher(ctx));
    const res = await searcher({ method: 'GET', url: URL });
    expect(res.statusCode).toBe(200);
    expect(SearcherFieldProfile.parse(res.json())).toEqual({
      fitness: null,
      experience: null,
      skills: [],
      equipment: [],
      organization: null,
      links: [],
      note: null,
      updatedAt: null,
    });
  });

  it('saves part of the profile and then all of it, and reads it back', async () => {
    const searcher = injectAs(ctx, await signInSearcher(ctx));
    const partial = await searcher({ method: 'PUT', url: URL, payload: { fitness: 'medium' } });
    expect(partial.statusCode).toBe(200);
    expect(SearcherFieldProfile.parse(partial.json())).toMatchObject({ fitness: 'medium', skills: [], note: null });

    const saved = await searcher({ method: 'PUT', url: URL, payload: filled });
    expect(saved.statusCode).toBe(200);
    const profile = SearcherFieldProfile.parse(saved.json());
    expect(profile).toMatchObject({ ...filled, organization: 'יחידת חילוץ גליל' });
    expect(profile.updatedAt).not.toBeNull();

    const read = SearcherFieldProfile.parse((await searcher({ method: 'GET', url: URL })).json());
    expect(read).toEqual(profile);
  });

  it('clears a field the searcher emptied', async () => {
    const searcher = injectAs(ctx, await signInSearcher(ctx));
    await searcher({ method: 'PUT', url: URL, payload: filled });
    const res = await searcher({ method: 'PUT', url: URL, payload: { ...filled, note: '   ', skills: [] } });
    expect(SearcherFieldProfile.parse(res.json())).toMatchObject({ note: null, skills: [] });
  });

  it('refuses a link that is not https, an unknown choice and a choice given twice', async () => {
    const searcher = injectAs(ctx, await signInSearcher(ctx));
    for (const payload of [
      { links: ['http://example.org'] },
      { links: ['javascript:alert(1)'] },
      { links: ['https://a.org', 'https://b.org', 'https://c.org', 'https://d.org'] },
      { links: ['https://a.org', 'https://a.org'] },
      { skills: ['flying'] },
      { equipment: ['gps', 'gps'] },
      { fitness: 'extreme' },
      { note: 'א'.repeat(501) },
    ]) {
      const res = await searcher({ method: 'PUT', url: URL, payload });
      expect(res.statusCode, JSON.stringify(payload)).toBe(400);
      expect(errorCode(res)).toBe('VALIDATION_ERROR');
    }
  });

  it('deletes every field', async () => {
    const searcher = injectAs(ctx, await signInSearcher(ctx));
    await searcher({ method: 'PUT', url: URL, payload: filled });
    const res = await searcher({ method: 'DELETE', url: URL });
    expect(res.statusCode).toBe(204);
    const read = SearcherFieldProfile.parse((await searcher({ method: 'GET', url: URL })).json());
    expect(read).toMatchObject({ fitness: null, experience: null, skills: [], links: [], note: null, updatedAt: null });
    expect((await searcher({ method: 'DELETE', url: URL })).statusCode).toBe(204);
  });

  it('is for searchers only: a commander has no profile here', async () => {
    const commander = injectAs(ctx, await signInCommander(ctx));
    expect((await commander({ method: 'GET', url: URL })).statusCode).toBe(403);
    expect((await commander({ method: 'PUT', url: URL, payload: filled })).statusCode).toBe(403);
    expect((await ctx.app.inject({ method: 'GET', url: URL })).statusCode).toBe(401);
  });

  it("shows the profile to the commander of the searcher's mission, and pushes each change to them", async () => {
    const commander = injectAs(ctx, await signInCommander(ctx));
    const mission = await createMission(commander);
    const user = await signInSearcher(ctx);
    const participantId = await addParticipant(ctx.db, {
      missionId: mission.id,
      callsign: 3,
      searcherId: user.searcherId,
    });
    const searcher = injectAs(ctx, user);

    const before = ParticipantList.parse(
      (await commander({ method: 'GET', url: `/api/missions/${mission.id}/participants` })).json(),
    );
    expect(before[0]?.fieldProfile).toBeNull();

    await searcher({ method: 'PUT', url: URL, payload: filled });
    const after = ParticipantList.parse(
      (await commander({ method: 'GET', url: `/api/missions/${mission.id}/participants` })).json(),
    );
    expect(after[0]?.fieldProfile).toMatchObject({ fitness: 'high', links: ['https://example.org/unit'] });

    const pushed = published.filter((event) => event.type === 'participant.updated');
    expect(pushed).toHaveLength(1);
    expect(pushed[0]).toMatchObject({
      missionId: mission.id,
      participant: { id: participantId, fieldProfile: { fitness: 'high' } },
    });

    await addParticipant(ctx.db, {
      missionId: (await createMission(commander)).id,
      callsign: 4,
      searcherId: user.searcherId,
      status: 'ended',
    });
    published = [];
    await searcher({ method: 'DELETE', url: URL });
    expect(published.filter((event) => event.type === 'participant.updated')).toHaveLength(1);
    const deleted = published.filter((event) => event.type === 'participant.updated').at(-1);
    expect(deleted).toMatchObject({ participant: { id: participantId, fieldProfile: null } });
    const cleared = ParticipantList.parse(
      (await commander({ method: 'GET', url: `/api/missions/${mission.id}/participants` })).json(),
    );
    expect(cleared[0]?.fieldProfile).toBeNull();
  });

  it('keeps the profile between missions and does not show it to the commander of another mission', async () => {
    const commander = injectAs(ctx, await signInCommander(ctx));
    const other = injectAs(ctx, await signInCommander(ctx));
    const first = await createMission(commander);
    const second = await createMission(commander);
    const foreign = await createMission(other);
    const user = await signInSearcher(ctx);
    await injectAs(ctx, user)({ method: 'PUT', url: URL, payload: filled });

    await addParticipant(ctx.db, { missionId: first.id, callsign: 1, searcherId: user.searcherId });
    await addParticipant(ctx.db, { missionId: second.id, callsign: 2, searcherId: user.searcherId });
    for (const mission of [first, second]) {
      const list = ParticipantList.parse(
        (await commander({ method: 'GET', url: `/api/missions/${mission.id}/participants` })).json(),
      );
      expect(list[0]?.fieldProfile).toMatchObject({ fitness: 'high' });
    }
    const denied = await other({ method: 'GET', url: `/api/missions/${first.id}/participants` });
    expect([403, 404]).toContain(denied.statusCode);
    const foreignList = ParticipantList.parse(
      (await other({ method: 'GET', url: `/api/missions/${foreign.id}/participants` })).json(),
    );
    expect(foreignList).toEqual([]);
  });

  it('does not let a searcher read the participants and so other searchers\u2019 profiles', async () => {
    const commander = injectAs(ctx, await signInCommander(ctx));
    const mission = await createMission(commander);
    const user = await signInSearcher(ctx);
    await addParticipant(ctx.db, { missionId: mission.id, callsign: 1, searcherId: user.searcherId });
    await addParticipant(ctx.db, { missionId: mission.id, callsign: 2 });
    const res = await injectAs(ctx, user)({ method: 'GET', url: `/api/missions/${mission.id}/participants` });
    expect(res.statusCode).toBe(403);
  });
});
