import {
  Mission,
  MissionPolygon,
  Sighting,
  TimelineEventList,
  type MissionEvent,
  type TimelineEvent,
} from '@trace/schemas';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
  addParticipant,
  createTestApp,
  injectAs,
  resetDb,
  signInCommander,
  signInSearcher,
  type TestContext,
  markOnline,
} from '../../testing';

const LKP_TIME = '2026-10-03T13:05:00+03:00';
const RING = [
  [35.12, 31.77],
  [35.14, 31.77],
  [35.14, 31.79],
  [35.12, 31.77],
];

describe('timeline: what the commander and the searchers do (UC-C19)', () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;
  let mission: Mission;
  let published: MissionEvent[];
  let publish: typeof ctx.realtime.publish;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());
  beforeEach(async () => {
    callsign = 3;
    await resetDb(ctx.db);
    commander = injectAs(ctx, await signInCommander(ctx));
    mission = Mission.parse(
      (
        await commander({
          method: 'POST',
          url: '/api/missions',
          payload: {
            name: 'מסע',
            rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
            lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: LKP_TIME },
          },
        })
      ).json(),
    );
    published = [];
    publish = ctx.realtime.publish.bind(ctx.realtime);
    ctx.realtime.publish = (event) => {
      published.push(event);
      publish(event);
    };
  });
  afterEach(() => {
    ctx.realtime.publish = publish;
  });

  const base = `/api/missions`;
  const timeline = async (): Promise<TimelineEvent[]> =>
    TimelineEventList.parse((await commander({ method: 'GET', url: `${base}/${mission.id}/timeline` })).json());
  const eventsOf = async <T extends TimelineEvent['type']>(type: T) =>
    (await timeline()).filter((e): e is Extract<TimelineEvent, { type: T }> => e.type === type);
  const recordedEvents = () => published.filter((e) => e.type === 'timeline.recorded');
  const polygon = async (name: string) =>
    MissionPolygon.parse(
      (
        await commander({
          method: 'POST',
          url: `${base}/${mission.id}/polygons`,
          payload: { name, geometry: { type: 'Polygon', coordinates: [RING] } },
        })
      ).json(),
    );
  let callsign = 3;
  const searcherIn = async (polygonId?: string, taskStatus?: 'ready' | 'searching') => {
    const user = await signInSearcher(ctx);
    callsign += 1;
    const id = await addParticipant(ctx.db, {
      missionId: mission.id,
      callsign,
      searcherId: user.searcherId,
      polygonId,
      taskStatus,
    });
    return { user, id, as: injectAs(ctx, user) };
  };

  describe('searching', () => {
    it('records the start of a search by the searcher, once', async () => {
      const a = await polygon('A');
      const { as, id } = await searcherIn(a.id, 'ready');
      const start = () => as({ method: 'POST', url: `${base}/${mission.id}/participation/search/start` });
      published.length = 0;
      expect((await start()).statusCode).toBe(200);
      expect((await start()).statusCode).toBe(200);
      const events = await eventsOf('search.started');
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        actor: { kind: 'searcher', participantId: id, callsign: 4 },
        subject: { kind: 'polygon', id: a.id, label: 'A' },
      });
      expect(recordedEvents()).toHaveLength(1);
    });

    it('does not record a resume after a personal pause as a new start', async () => {
      const a = await polygon('A');
      const { as } = await searcherIn(a.id, 'ready');
      await as({ method: 'POST', url: `${base}/${mission.id}/participation/search/start` });
      await as({ method: 'POST', url: `${base}/${mission.id}/participation/search/pause` });
      await as({ method: 'POST', url: `${base}/${mission.id}/participation/search/resume` });
      expect(await eventsOf('search.started')).toHaveLength(1);
    });

    it('records the end of a search', async () => {
      const a = await polygon('A');
      const { as } = await searcherIn(a.id, 'searching');
      expect((await as({ method: 'POST', url: `${base}/${mission.id}/participation/search/finish` })).statusCode).toBe(
        200,
      );
      const [event] = await eventsOf('search.finished');
      expect(event).toMatchObject({ subject: { kind: 'polygon', id: a.id, label: 'A' }, actor: { kind: 'searcher' } });
    });

    it('records nothing when the start is refused', async () => {
      const { as } = await searcherIn();
      const res = await as({ method: 'POST', url: `${base}/${mission.id}/participation/search/start` });
      expect(res.statusCode).toBe(409);
      expect(await eventsOf('search.started')).toHaveLength(0);
    });
  });

  describe('assignment', () => {
    const assign = (participantId: string, polygonId: string) =>
      commander({
        method: 'PUT',
        url: `${base}/${mission.id}/participants/${participantId}/assignment`,
        payload: { polygonId },
      });

    it('records a first assignment and then a move, naming the previous polygon', async () => {
      const [a, b] = [await polygon('A'), await polygon('B')];
      const { id } = await searcherIn();
      await assign(id, a!.id);
      await markOnline(ctx.db, id);
      await assign(id, b!.id);
      const events = await eventsOf('participant.assigned');
      expect(events.map((e) => e.details)).toEqual([
        { polygonId: a!.id, polygonName: 'A', previousPolygonName: null },
        { polygonId: b!.id, polygonName: 'B', previousPolygonName: 'A' },
      ]);
      expect(events[0]).toMatchObject({
        actor: { kind: 'commander' },
        subject: { kind: 'participant', id, callsign: 4 },
      });
    });

    it('records nothing for the same polygon again', async () => {
      const a = await polygon('A');
      const { id } = await searcherIn();
      await assign(id, a.id);
      await assign(id, a.id);
      expect(await eventsOf('participant.assigned')).toHaveLength(1);
    });
  });

  describe('joining and leaving', () => {
    it('records a join and a rejoin after the activity ended', async () => {
      const user = await signInSearcher(ctx);
      const as = injectAs(ctx, user);
      const join = () => as({ method: 'POST', url: `/api/join/${mission.joinCode}` });
      await join();
      await join();
      const first = await eventsOf('participant.joined');
      expect(first).toHaveLength(1);
      expect(first[0]).toMatchObject({ details: { rejoined: false }, actor: { kind: 'searcher' } });
      await as({ method: 'POST', url: `${base}/${mission.id}/participation/finish-activity` });
      await join();
      const second = await eventsOf('participant.joined');
      expect(second.map((e) => e.details.rejoined)).toEqual([false, true]);
    });

    it('records the commander ending a searcher, and a searcher leaving', async () => {
      const a = await searcherIn();
      await commander({ method: 'POST', url: `${base}/${mission.id}/participants/${a.id}/end` });
      await commander({ method: 'POST', url: `${base}/${mission.id}/participants/${a.id}/end` });
      const b = await searcherIn();
      await b.as({ method: 'POST', url: `${base}/${mission.id}/participation/finish-activity` });
      const events = await eventsOf('participant.ended');
      expect(events.map((e) => e.actor.kind)).toEqual(['commander', 'searcher']);
      expect(events[0]?.subject).toMatchObject({ kind: 'participant', id: a.id });
    });
  });

  describe('messages', () => {
    it('records a message the commander sent, a critical one included', async () => {
      await searcherIn();
      await searcherIn();
      for (const urgency of ['normal', 'critical']) {
        const res = await commander({
          method: 'POST',
          url: `${base}/${mission.id}/messages`,
          payload: { target: { kind: 'mission' }, urgency, body: 'חזרו' },
        });
        expect(res.statusCode).toBe(201);
      }
      const events = await eventsOf('message.sent');
      expect(events.map((e) => e.details)).toEqual([
        { urgency: 'normal', recipients: 2 },
        { urgency: 'critical', recipients: 2 },
      ]);
      expect(events[0]).toMatchObject({ actor: { kind: 'commander' }, subject: { kind: 'message' } });
    });

    it('does not record a message that has no recipients', async () => {
      const res = await commander({
        method: 'POST',
        url: `${base}/${mission.id}/messages`,
        payload: { target: { kind: 'mission' }, urgency: 'normal', body: 'שלום' },
      });
      expect(res.statusCode).toBe(409);
      expect(await eventsOf('message.sent')).toHaveLength(0);
    });

    it('does not record the system messages of a mission pause', async () => {
      await searcherIn();
      await commander({ method: 'POST', url: `${base}/${mission.id}/pause` });
      expect(await eventsOf('message.sent')).toHaveLength(0);
    });
  });

  describe('polygons and the LKP', () => {
    it('records a rename with the previous name, and not an unchanged name', async () => {
      const a = await polygon('A');
      const patch = (name: string) =>
        commander({ method: 'PATCH', url: `${base}/${mission.id}/polygons/${a.id}`, payload: { name } });
      await patch('אגם');
      await patch('אגם');
      const events = await eventsOf('polygon.renamed');
      expect(events).toHaveLength(1);
      expect(events[0]).toMatchObject({
        details: { previousName: 'A' },
        subject: { kind: 'polygon', id: a.id, label: 'אגם' },
      });
    });

    it('records an accepted sighting as the LKP, and a rejected one not', async () => {
      const add = async (observedAt: string) =>
        Sighting.parse(
          (
            await commander({
              method: 'POST',
              url: `${base}/${mission.id}/sightings`,
              payload: {
                position: { type: 'Point', coordinates: [35.13, 31.78] },
                observedAt,
                description: 'ראו אותו',
                source: 'witness',
              },
            })
          ).json(),
        );
      const decide = (id: string, decision: string) =>
        commander({
          method: 'PUT',
          url: `${base}/${mission.id}/sightings/${id}/lkp-decision`,
          payload: { decision },
        });
      await decide((await add('2026-10-03T14:00:00+03:00')).id, 'rejected');
      await decide((await add('2026-10-03T15:00:00+03:00')).id, 'accepted');
      const lkps = await eventsOf('lkp.changed');
      expect(lkps).toHaveLength(2);
      expect(lkps[1]?.details).toEqual({
        observedAt: new Date('2026-10-03T15:00:00+03:00').toISOString(),
        previousObservedAt: new Date(LKP_TIME).toISOString(),
      });
      expect(lkps[1]?.actor.kind).toBe('commander');
    });
  });
});
