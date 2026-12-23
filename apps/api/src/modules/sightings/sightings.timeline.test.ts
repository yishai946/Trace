import { Mission, Sighting, TimelineEventList } from '@trace/schemas';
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

const payload = (overrides: Record<string, unknown> = {}) => ({
  position: { type: 'Point', coordinates: [35.14, 31.77] },
  observedAt: '2026-10-03T14:22:00+03:00',
  description: 'מטייל ראה אדם',
  source: 'witness',
  ...overrides,
});

describe('sightings on the Timeline (UC-C19)', () => {
  let ctx: TestContext;
  let missionId: string;
  let commander: Awaited<ReturnType<typeof signInCommander>>;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());

  beforeEach(async () => {
    await resetDb(ctx.db);
    commander = await signInCommander(ctx);
    const res = await injectAs(
      ctx,
      commander,
    )({
      method: 'POST',
      url: '/api/missions',
      payload: {
        name: 'מסע',
        rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
        lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T13:05:00+03:00' },
      },
    });
    missionId = Mission.parse(res.json()).id;
  });

  const sightingEvents = async () => {
    const res = await injectAs(ctx, commander)({ method: 'GET', url: `/api/missions/${missionId}/timeline` });
    return TimelineEventList.parse(res.json()).filter((event) => event.type === 'sighting.added');
  };

  it("records the commander's sighting with who added it", async () => {
    const res = await injectAs(
      ctx,
      commander,
    )({ method: 'POST', url: `/api/missions/${missionId}/sightings`, payload: payload() });
    const sighting = Sighting.parse(res.json());
    const [event, ...rest] = await sightingEvents();
    expect(rest).toEqual([]);
    expect(event).toMatchObject({
      type: 'sighting.added',
      actor: { kind: 'commander', name: 'מנהל' },
      subject: { kind: 'sighting', id: sighting.id },
      details: { source: 'witness' },
    });
  });

  it("records a searcher's sighting once, even when the phone sends it again", async () => {
    const searcher = await signInSearcher(ctx, { name: 'אלון שגיא' });
    await addParticipant(ctx.db, { missionId, callsign: 7, searcherId: searcher.searcherId });
    const send = () =>
      injectAs(
        ctx,
        searcher,
      )({
        method: 'POST',
        url: `/api/missions/${missionId}/sightings`,
        payload: payload({ id: '0192f3a0-7b2e-7c3a-9d41-5e6f7a8b9c0d', source: 'self' }),
      });
    expect((await send()).statusCode).toBe(201);
    expect((await send()).statusCode).toBe(200);
    const events = await sightingEvents();
    expect(events).toHaveLength(1);
    expect(events[0]).toMatchObject({
      actor: { kind: 'searcher', callsign: 7, name: 'אלון שגיא' },
      details: { source: 'self' },
    });
  });
});
