import { eq } from 'drizzle-orm';
import { missions } from '../../db/schema';
import { Mission, ProfileQuestionnaire, TimelineEventList } from '@trace/schemas';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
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
import { checkedProbabilities } from './profileQuestionnaire.service';

describe('the profile questionnaire (UC-C22)', () => {
  let ctx: TestContext;
  let commander: TestUser;
  let inject: ReturnType<typeof injectAs>;
  let missionId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.db);
    ctx.classifier.fail = false;
    ctx.classifier.requests.length = 0;
    ctx.classifier.answer = { hiker: 3, runner: 1 };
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
          description: 'נועם הלך לטייל לבד בשביל ולא חזר, טלפון 0501234567',
        },
        rallyPoint,
        lkp,
      },
    });
    missionId = Mission.parse(created.json()).id;
  });
  afterAll(() => ctx.close());

  const step = (payload: object = {}, as = inject, id = missionId) =>
    as({ method: 'POST', url: `/api/missions/${id}/profile-questionnaire`, payload });

  it('returns the categories from the classifier, best first, and the next question', async () => {
    const res = await step({ answers: [] });
    expect(res.statusCode).toBe(200);
    const body = ProfileQuestionnaire.parse(res.json());
    expect(body.categories).toEqual([
      { value: 'hiker', probability: 0.75 },
      { value: 'runner', probability: 0.25 },
    ]);
    expect(body.judged).toBe(true);
    expect(body.next?.id).toBeTruthy();
    expect(body.stopReason).toBeNull();
  });

  it('sends the classifier the text without the name and the phone, with the age answered from the mission', async () => {
    await step({ answers: [{ questionId: 'activity', optionId: 'hike' }] });
    const [request] = ctx.classifier.requests;
    expect(request?.text).toContain('טיול רגלי');
    expect(request?.text).not.toContain('נועם');
    expect(request?.text).not.toContain('0501234567');
    expect(request?.answers.map((a) => a.questionId)).toEqual(['age', 'activity']);
  });

  it('never asks the age when the mission has one, nor a question twice', async () => {
    const answers = [{ questionId: 'activity', optionId: 'hike' }];
    const body = ProfileQuestionnaire.parse((await step({ answers })).json());
    expect(body.next?.id).not.toBe('age');
    expect(body.next?.id).not.toBe('activity');
  });

  it('collects the facts and ends when nothing is left, recording it on the Timeline', async () => {
    ctx.classifier.answer = { dementia: 0.9, hiker: 0.1 };
    const answers = [
      { questionId: 'activity', optionId: 'none' },
      { questionId: 'condition', optionId: 'dementia' },
      { questionId: 'circumstances', optionId: 'none' },
      { questionId: 'mobility', optionId: 'limited' },
      { questionId: 'direction', optionId: 'ne' },
      { questionId: 'destination', text: 'בית הוריו' },
    ];
    const body = ProfileQuestionnaire.parse((await step({ answers, finish: true })).json());
    expect(body.next).toBeNull();
    expect(body.stopReason).toBe('stopped');
    expect(body.facts).toEqual({ mobility: 'limited', travelDirection: 'ne', destination: 'בית הוריו' });
    expect(ctx.classifier.requests[0]?.text).not.toContain('בית הוריו');
    const timeline = TimelineEventList.parse(
      (await inject({ method: 'GET', url: `/api/missions/${missionId}/timeline` })).json(),
    );
    const events = timeline.filter((event) => event.type === 'mission.profile_suggested');
    expect(events.map((event) => event.details)).toEqual([{ fields: ['lpbCategory', 'mobility'] }]);
    expect(JSON.stringify(events)).not.toContain('נועם');
  });

  it('records the run only when finished, not on every step', async () => {
    await step({ answers: [{ questionId: 'activity', optionId: 'hike' }] });
    const events = async () =>
      TimelineEventList.parse(
        (await inject({ method: 'GET', url: `/api/missions/${missionId}/timeline` })).json(),
      ).filter((event) => event.type === 'mission.profile_suggested');
    expect(await events()).toHaveLength(0);
    await step({ answers: [{ questionId: 'activity', optionId: 'hike' }], finish: true });
    expect(await events()).toHaveLength(1);
  });

  it('judges nothing when there is too little to go on', async () => {
    const created = await inject({
      method: 'POST',
      url: '/api/missions',
      payload: { name: 'ריק', missingPerson: { age: null, description: 'קצר' }, rallyPoint, lkp },
    });
    const empty = Mission.parse(created.json()).id;
    const body = ProfileQuestionnaire.parse((await step({ answers: [] }, inject, empty)).json());
    expect(body).toMatchObject({ categories: [], judged: false });
    expect(body.next?.id).toBe('activity');
    expect(ctx.classifier.requests).toHaveLength(0);
  });

  it('says 503 when the classifier is down, and 400 for an unknown question or answer, or one given twice', async () => {
    ctx.classifier.fail = true;
    const down = await step({ answers: [] });
    expect(down.statusCode).toBe(503);
    expect(down.json().error.code).toBe('SERVICE_UNAVAILABLE');
    ctx.classifier.fail = false;
    for (const answers of [
      [{ questionId: 'nope', optionId: 'x' }],
      [{ questionId: 'activity', optionId: 'nope' }],
      [
        { questionId: 'activity', optionId: 'hike' },
        { questionId: 'activity', optionId: 'run' },
      ],
    ]) {
      expect((await step({ answers })).statusCode).toBe(400);
    }
  });

  it('is for the mission commander only, and not once the mission ended', async () => {
    const searcher = await signInSearcher(ctx);
    expect((await step({}, injectAs(ctx, searcher))).statusCode).toBe(404);
    await ctx.db.update(missions).set({ status: 'ended_stopped' }).where(eq(missions.id, missionId));
    expect((await step({})).statusCode).toBe(409);
  });
});

describe('checkedProbabilities', () => {
  it('keeps the categories of the book and renormalises', () => {
    expect(checkedProbabilities({ hiker: 2, runner: 2, astronaut: 5, camper: Number.NaN, angler: -1 })).toEqual([
      { value: 'hiker', probability: 0.5 },
      { value: 'runner', probability: 0.5 },
    ]);
  });
  it('is nothing when nothing is usable', () => expect(checkedProbabilities({ astronaut: 1 })).toEqual([]));
});
