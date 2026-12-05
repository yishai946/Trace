import { Mission, SeenIds } from '@trace/schemas';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createTestApp, injectAs, resetDb, signInCommander, signInSearcher, type TestContext } from '../../testing';

describe('What a commander has seen and acknowledged (#444)', () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());
  beforeEach(async () => {
    await resetDb(ctx.db);
    commander = injectAs(ctx, await signInCommander(ctx));
  });

  async function createMission(as: ReturnType<typeof injectAs>) {
    const res = await as({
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
  const mark = (as: typeof commander, missionId: string, kind: string, ids: string[]) =>
    as({ method: 'POST', url: `/api/missions/${missionId}/seen`, payload: { kind, ids } });
  const seenOf = async (as: typeof commander, missionId: string) =>
    SeenIds.parse((await as({ method: 'GET', url: `/api/missions/${missionId}/seen` })).json()).ids.sort();
  const acksOf = async (as: typeof commander) =>
    SeenIds.parse((await as({ method: 'GET', url: '/api/me/sos-acks' })).json()).ids.sort();

  it('starts empty and keeps what was marked, once, however many times it is sent', async () => {
    const mission = await createMission(commander);
    const [a, b] = [randomUUID(), randomUUID()];
    expect(await seenOf(commander, mission.id)).toEqual([]);
    expect((await mark(commander, mission.id, 'seen', [a])).statusCode).toBe(204);
    expect((await mark(commander, mission.id, 'seen', [a, b])).statusCode).toBe(204);
    expect(await seenOf(commander, mission.id)).toEqual([a, b].sort());
  });

  it('keeps seen and acknowledged apart, and lists the acknowledged of every mission', async () => {
    const first = await createMission(commander);
    const second = await createMission(commander);
    const [seen, ackA, ackB] = [randomUUID(), randomUUID(), randomUUID()];
    await mark(commander, first.id, 'seen', [seen]);
    await mark(commander, first.id, 'sos_ack', [ackA]);
    await mark(commander, second.id, 'sos_ack', [ackB]);
    expect(await seenOf(commander, first.id)).toEqual([seen]);
    expect(await acksOf(commander)).toEqual([ackA, ackB].sort());
  });

  it('is private to the commander: another commander starts with nothing, and cannot mark in this mission', async () => {
    const mission = await createMission(commander);
    const id = randomUUID();
    await mark(commander, mission.id, 'sos_ack', [id]);
    const other = injectAs(ctx, await signInCommander(ctx));
    expect(await acksOf(other)).toEqual([]);
    expect((await mark(other, mission.id, 'seen', [id])).statusCode).toBe(404);
    expect((await other({ method: 'GET', url: `/api/missions/${mission.id}/seen` })).statusCode).toBe(404);
  });

  it('refuses a searcher, a bad body and a session that is not signed in', async () => {
    const mission = await createMission(commander);
    const searcher = injectAs(ctx, await signInSearcher(ctx, { name: 'מחפש' }));
    expect((await mark(searcher, mission.id, 'seen', [randomUUID()])).statusCode).toBe(403);
    expect((await searcher({ method: 'GET', url: '/api/me/sos-acks' })).statusCode).toBe(403);
    expect((await mark(commander, mission.id, 'other', [randomUUID()])).statusCode).toBe(400);
    expect((await mark(commander, mission.id, 'seen', ['x'])).statusCode).toBe(400);
    expect((await ctx.app.inject({ method: 'GET', url: '/api/me/sos-acks' })).statusCode).toBe(401);
  });
});
