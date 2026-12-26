import { ApiError, Mission, ProfileSuggestion, TimelineEventList } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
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
import { lkp, rallyPoint } from '../missions/fixtures';
import { toSuggestion } from './profileSuggestion.service';

const description = 'מטייל מנוסה בן שבעים, הלך לבד בשביל בהרים עם תרמיל קטן ולא חזר, קשה לו ללכת מהר';

describe('suggesting a profile (UC-C22)', () => {
  let ctx: TestContext;
  let commander: TestUser;
  let inject: ReturnType<typeof injectAs>;
  let missionId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.db);
    ctx.suggestions.fail = false;
    ctx.suggestions.requests.length = 0;
    ctx.suggestions.answer = {
      lpbCategory: [
        { value: 'aircraft', probability: 0.5 },
        { value: 'astronaut', probability: 0.9 },
        { value: 'abduction', probability: 0.3 },
        { value: 'aircraft', probability: 0.1 },
      ],
      terrainType: [{ value: 'dry-mountain', probability: 1.4 }],
      mobility: [{ value: 'limited', probability: 0.7 }],
    };
    commander = await signInCommander(ctx);
    inject = injectAs(ctx, commander);
    const created = await inject({
      method: 'POST',
      url: '/api/missions',
      payload: {
        name: 'מסע',
        missingPerson: {
          name: 'נועם אברהם',
          age: 70,
          description: `נועם ${description}`,
          additionalInfo: 'ל נועם יש מקל',
        },
        rallyPoint,
        lkp,
      },
    });
    missionId = Mission.parse(created.json()).id;
  });
  afterAll(() => ctx.close());

  const suggest = (payload: object = {}, as = inject, id = missionId) =>
    as({ method: 'POST', url: `/api/missions/${id}/profile-suggestion`, payload });
  const current = async () => (await inject({ method: 'GET', url: `/api/missions/${missionId}` })).json();

  it('returns the checked options, best first, and saves nothing', async () => {
    const before = await current();
    const res = await suggest();
    expect(res.statusCode).toBe(200);
    expect(ProfileSuggestion.parse(res.json())).toEqual({
      enoughInformation: true,
      lpbCategory: [
        { value: 'aircraft', probability: 0.5 },
        { value: 'abduction', probability: 0.3 },
      ],
      terrainType: [{ value: 'dry-mountain', probability: 1 }],
      mobility: [{ value: 'limited', probability: 0.7 }],
    });
    expect(await current()).toEqual(before);
  });

  it('sends the saved description and the age, never the name', async () => {
    await suggest();
    expect(ctx.suggestions.requests).toHaveLength(1);
    const [request] = ctx.suggestions.requests;
    expect(request?.age).toBe(70);
    expect(request?.text).toContain('מטייל מנוסה');
    expect(JSON.stringify(request)).not.toMatch(/נועם|אברהם/);
  });

  it('reads the text it is given instead of the saved one, also without the name', async () => {
    await suggest({ text: 'אברהם נעלם אחרי שיצא לדוג בנהר הירדן בבוקר, בן שמונים' });
    const [request] = ctx.suggestions.requests;
    expect(request?.text).toContain('נעלם אחרי שיצא לדוג');
    expect(request?.text).not.toContain('אברהם');
  });

  it('keeps the highest probability of a value that comes twice', () => {
    const raw = {
      lpbCategory: [
        { value: 'abduction', probability: 0.1 },
        { value: 'aircraft', probability: 0.2 },
        { value: 'abduction', probability: 0.9 },
      ],
      terrainType: [],
      mobility: [],
    };
    expect(toSuggestion(raw).lpbCategory).toEqual([
      { value: 'abduction', probability: 0.9 },
      { value: 'aircraft', probability: 0.2 },
    ]);
  });

  it('removes phone numbers and e-mails from the text it sends', async () => {
    await suggest({ text: 'נעלם בנהר, התקשרו לאחיו 052-1234567 או kobi@example.com ואמרו שהוא מטייל מנוסה' });
    const [request] = ctx.suggestions.requests;
    expect(request?.text).toContain('מטייל מנוסה');
    expect(request?.text).not.toMatch(/1234567|kobi@/);
  });

  it('says there is not enough information, without calling the service, for a short or empty text', async () => {
    for (const text of ['', '   ', 'מטייל']) {
      const res = await suggest({ text });
      expect(ProfileSuggestion.parse(res.json())).toEqual({
        enoughInformation: false,
        lpbCategory: [],
        terrainType: [],
        mobility: [],
      });
    }
    expect(ctx.suggestions.requests).toHaveLength(0);
  });

  it('says there is not enough information when the service gives nothing usable', async () => {
    ctx.suggestions.answer = { lpbCategory: [{ value: 'astronaut', probability: 1 }], terrainType: [], mobility: [] };
    const res = await suggest();
    expect(ProfileSuggestion.parse(res.json()).enoughInformation).toBe(false);
  });

  it('answers 503 with a clear message when the service fails, and the mission is unchanged', async () => {
    ctx.suggestions.fail = true;
    const before = await current();
    const res = await suggest();
    expect(res.statusCode).toBe(503);
    const error = ApiError.parse(res.json()).error;
    expect(error.code).toBe('SERVICE_UNAVAILABLE');
    expect(error.message).toMatch(/by hand/);
    expect(await current()).toEqual(before);
  });

  it('answers 503 when the service is not set up', async () => {
    const saved = ctx.deps.profileSuggestions;
    ctx.deps.profileSuggestions = undefined;
    const res = await suggest();
    ctx.deps.profileSuggestions = saved;
    expect(res.statusCode).toBe(503);
  });

  it('refuses an ended mission, a text over the limit, a searcher and another commander', async () => {
    expect((await suggest({ text: 'א'.repeat(4001) })).statusCode).toBe(400);
    const searcher = await signInSearcher(ctx);
    const other = await signInCommander(ctx);
    expect((await suggest({}, injectAs(ctx, searcher))).statusCode).toBe(404);
    expect((await suggest({}, injectAs(ctx, other))).statusCode).toBe(404);
    expect(
      (await ctx.app.inject({ method: 'POST', url: `/api/missions/${missionId}/profile-suggestion` })).statusCode,
    ).toBe(401);
    await ctx.db.update(missions).set({ status: 'ended_stopped' }).where(eq(missions.id, missionId));
    expect((await suggest()).statusCode).toBe(409);
    expect(ctx.suggestions.requests).toHaveLength(0);
  });

  const timeline = async () => {
    const res = await inject({ method: 'GET', url: `/api/missions/${missionId}/timeline` });
    return TimelineEventList.parse(res.json());
  };
  const save = (profile: object, fromSuggestion: string[]) =>
    inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/details`,
      payload: { name: 'מסע', missingPerson: { profile }, fromSuggestion },
    });

  it('records on the Timeline which fields got a suggestion, without the text or the name', async () => {
    await suggest();
    const events = (await timeline()).filter((event) => event.type === 'mission.profile_suggested');
    expect(events.map((event) => event.details)).toEqual([{ fields: ['lpbCategory', 'terrainType', 'mobility'] }]);
    expect(JSON.stringify(events)).not.toContain('נועם');
    expect(JSON.stringify(events)).not.toContain('מטייל');
  });

  it('records nothing when the mission ended while the suggestion was being made', async () => {
    const answer = ctx.suggestions.answer;
    vi.spyOn(ctx.suggestions.provider, 'suggest').mockImplementationOnce(async () => {
      await ctx.db.update(missions).set({ status: 'ended_stopped' }).where(eq(missions.id, missionId));
      return answer;
    });
    expect((await suggest()).statusCode).toBe(409);
    expect((await timeline()).some((event) => event.type === 'mission.profile_suggested')).toBe(false);
  });

  it('records nothing when there was not enough to suggest from', async () => {
    await suggest({ text: 'קצר' });
    expect((await timeline()).some((event) => event.type === 'mission.profile_suggested')).toBe(false);
  });

  it('records which changed values were adopted from the suggestion', async () => {
    const res = await save({ mobility: 'limited', experience: 'some' }, ['mobility', 'terrainType']);
    expect(res.statusCode).toBe(200);
    const changed = (await timeline()).filter((event) => event.type === 'mission.profile_changed');
    expect(changed.at(-1)?.details).toEqual({
      fields: ['experience', 'mobility'],
      adopted: { mobility: 'limited' },
    });
  });

  it('records no adoption for a profile filled by hand', async () => {
    await save({ mobility: 'full' }, []);
    const changed = (await timeline()).filter((event) => event.type === 'mission.profile_changed');
    expect(changed.at(-1)?.details).toEqual({ fields: ['mobility'] });
  });
});
