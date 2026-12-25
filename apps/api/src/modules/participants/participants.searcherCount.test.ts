import { Mission, type MissionEvent } from '@trace/schemas';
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

const ring = [
  [35.12, 31.77],
  [35.14, 31.77],
  [35.14, 31.79],
  [35.12, 31.77],
];

/** The other searchers of a polygon hear of its count only through `polygon.saved`, which goes to the whole mission. */
describe('the searcher count of a polygon is announced to the mission (#830)', () => {
  let ctx: TestContext;
  let commander: ReturnType<typeof injectAs>;
  let mission: Mission;
  let searcher: ReturnType<typeof injectAs>;
  let id: string;
  let a: string;
  let b: string;
  let published: MissionEvent[];

  beforeAll(async () => {
    ctx = await createTestApp();
    const publish = ctx.realtime.publish.bind(ctx.realtime);
    ctx.realtime.publish = (event) => {
      published.push(event);
      publish(event);
    };
  });
  afterAll(() => ctx.close());

  const post = async (url: string, payload?: object) => {
    const res = await commander({ method: 'POST', url, payload });
    expect(res.statusCode, res.body).toBeLessThan(300);
    return res.json<{ id: string }>();
  };
  const assign = (polygonId: string) =>
    commander({
      method: 'PUT',
      url: `/api/missions/${mission.id}/participants/${id}/assignment`,
      payload: { polygonId },
    });
  const counts = () =>
    published.flatMap((e) => (e.type === 'polygon.saved' ? [[e.polygon.id, e.polygon.activeSearchers]] : []));

  beforeEach(async () => {
    published = [];
    await resetDb(ctx.db);
    commander = injectAs(ctx, await signInCommander(ctx));
    mission = Mission.parse(
      await post('/api/missions', {
        name: 'מסע',
        rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
        lkp: { position: { type: 'Point', coordinates: [35.137, 31.769] }, observedAt: '2026-10-03T13:05:00+03:00' },
      }),
    );
    const polygon = async (name: string) =>
      (await post(`/api/missions/${mission.id}/polygons`, { name, geometry: { type: 'Polygon', coordinates: [ring] } }))
        .id;
    a = await polygon('A');
    b = await polygon('B');
    const user = await signInSearcher(ctx);
    searcher = injectAs(ctx, user);
    id = await addParticipant(ctx.db, { missionId: mission.id, callsign: 4, searcherId: user.searcherId });
    await assign(a);
    published = [];
  });

  it('after a move, for the polygon left and the one joined', async () => {
    expect((await assign(b)).statusCode).toBe(200);
    expect(counts()).toEqual(
      expect.arrayContaining([
        [a, 0],
        [b, 1],
      ]),
    );
    expect(counts()).toHaveLength(2);
  });

  it('after an assignment to an active polygon', async () => {
    await assign(b);
    await assign(a);
    published = [];
    await assign(b);
    expect(counts()).toContainEqual([b, 1]);
  });

  it('after the searcher finishes the search', async () => {
    await searcher({ method: 'POST', url: `/api/missions/${mission.id}/participation/search/start` });
    published = [];
    const res = await searcher({ method: 'POST', url: `/api/missions/${mission.id}/participation/search/finish` });
    expect(res.statusCode).toBe(200);
    expect(counts()).toEqual([[a, 0]]);
  });

  it('after the commander ends the activity of the searcher', async () => {
    const res = await commander({ method: 'POST', url: `/api/missions/${mission.id}/participants/${id}/end` });
    expect(res.statusCode).toBe(200);
    expect(counts()).toEqual([[a, 0]]);
  });
});
