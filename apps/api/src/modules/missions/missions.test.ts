import { EMPTY_MISSION_PROFILE } from '@trace/domain';
import { isJoinCode, MAX_PHOTO_BYTES } from '@trace/domain';
import { ApiError, Mission, MissionList } from '@trace/schemas';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { missionPhotos, missions, users } from '../../db/schema';
import { missionPhotoKey } from '../../storage';
import {
  addParticipant,
  createTestApp,
  injectAs,
  PNG_BYTES as PNG,
  resetDb,
  signInCommander,
  signInSearcher,
  type TestContext,
  type TestUser,
} from '../../testing';
import { lkp, rallyPoint } from './fixtures';
import { createMission } from './missions.service';

/** The smallest file that passes as a JPEG: its signature and a few more bytes. */
const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]);

const issuePaths = (body: unknown) => {
  const details = ApiError.parse(body).error.details as { issues: { path: string }[] };
  return details.issues.map((issue) => issue.path);
};

describe('missions', () => {
  let ctx: TestContext;
  let commander: TestUser;
  let inject: ReturnType<typeof injectAs>;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  beforeEach(async () => {
    await resetDb(ctx.db);
    commander = await signInCommander(ctx);
    inject = injectAs(ctx, commander);
  });
  afterAll(() => ctx.close());

  const post = (payload: object) => inject({ method: 'POST', url: '/api/missions', payload });

  it('creates an active mission with a join code, rally point and LKP', async () => {
    const res = await post({
      name: 'מסע 0412',
      missingPerson: { name: 'נועם אברהם', age: 74, disappearedAt: '2026-10-03T11:20:00+03:00' },
      rallyPoint,
      lkp,
    });
    expect(res.statusCode).toBe(201);
    const mission = Mission.parse(res.json());
    expect(mission.status).toBe('active');
    expect(isJoinCode(mission.joinCode)).toBe(true);
    expect(mission.rallyPoint).toEqual(rallyPoint);
    expect(mission.missingPerson).toMatchObject({ name: 'נועם אברהם', age: 74, description: null });
    expect(mission.missingPerson.disappearedAt).toBe('2026-10-03T08:20:00.000Z');
    expect(mission.lkp?.position.coordinates).toEqual([35.137, 31.769]);
  });

  it('requires a rally point (decision 91)', async () => {
    const res = await post({ name: 'מסע' });
    expect(res.statusCode).toBe(400);
    expect(ApiError.parse(res.json()).error.code).toBe('VALIDATION_ERROR');
    expect(issuePaths(res.json())).toContain('/rallyPoint');
  });

  it('requires an LKP', async () => {
    const res = await post({ name: 'מסע', rallyPoint });
    expect(res.statusCode).toBe(400);
    expect(issuePaths(res.json())).toContain('/lkp');
  });

  it('refuses a last-seen time in the future', async () => {
    const observedAt = new Date(Date.now() + 3_600_000).toISOString();
    const res = await post({ name: 'מסע', rallyPoint, lkp: { ...lkp, observedAt } });
    expect(res.statusCode).toBe(400);
    expect(issuePaths(res.json())).toContain('/lkp/observedAt');
  });

  it('names a missing mission name', async () => {
    const res = await post({ name: ' ', rallyPoint, lkp });
    expect(res.statusCode).toBe(400);
    expect(issuePaths(res.json())).toContain('/name');
  });

  it('lets only an admin create a mission: a commander and a searcher have no such route (decision 118)', async () => {
    const payload = { name: 'מסע', rallyPoint, lkp };
    const commander = await signInCommander(ctx);
    const searcher = await signInSearcher(ctx);
    for (const user of [commander, searcher]) {
      for (const url of ['/api/missions', '/api/admin/missions']) {
        const res = await ctx.app.inject({ method: 'POST', url, headers: user.headers, payload });
        expect(res.statusCode).toBeGreaterThanOrEqual(403);
        expect(res.statusCode).toBeLessThanOrEqual(404);
      }
    }
    const list = MissionList.parse((await injectAs(ctx, commander)({ method: 'GET', url: '/api/missions' })).json());
    expect(list).toEqual([]);
  });

  it('gives every mission its own join code', async () => {
    const codes = new Set<string>();
    for (let i = 0; i < 5; i++)
      codes.add(Mission.parse((await post({ name: `מסע ${i}`, rallyPoint, lkp })).json()).joinCode);
    expect(codes.size).toBe(5);
  });

  it('lists missions newest first and gets one by id', async () => {
    const first = Mission.parse((await post({ name: 'ראשון', rallyPoint, lkp })).json());
    const second = Mission.parse((await post({ name: 'שני', rallyPoint, lkp })).json());

    const list = MissionList.parse((await inject({ method: 'GET', url: '/api/missions' })).json());
    expect(list.map((m) => m.id)).toEqual([second.id, first.id]);

    const one = await inject({ method: 'GET', url: `/api/missions/${first.id}` });
    expect(Mission.parse(one.json()).name).toBe('ראשון');
  });

  it('shows who runs the mission and the phone to call them, null when they have none', async () => {
    const created = Mission.parse((await post({ name: 'ראשון', rallyPoint, lkp })).json());
    expect(created.commander).toEqual({ name: 'מנהל', phoneNumber: null });
    await ctx.db.update(users).set({ phoneNumber: '+972501234567' }).where(eq(users.id, commander.userId));
    const one = await inject({ method: 'GET', url: `/api/missions/${created.id}` });
    expect(Mission.parse(one.json()).commander).toEqual({ name: 'מנהל', phoneNumber: '+972501234567' });
    const list = MissionList.parse((await inject({ method: 'GET', url: '/api/missions' })).json());
    expect(list[0]?.commander.phoneNumber).toBe('+972501234567');
  });

  it('returns 404 for an unknown mission and 400 for a malformed id', async () => {
    const missing = await inject({ method: 'GET', url: '/api/missions/00000000-0000-4000-8000-000000000000' });
    expect(missing.statusCode).toBe(404);
    const malformed = await inject({ method: 'GET', url: '/api/missions/not-a-uuid' });
    expect(malformed.statusCode).toBe(400);
  });

  it('retries when a generated join code is already taken', async () => {
    // Both missions first draw AA-AAA; the second then retries and draws BB-BBB.
    const sequence = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1];
    let i = 0;
    const random = () => sequence[i++ % sequence.length] ?? 0;
    const input = {
      name: 'מסע',
      missingPerson: {
        name: null,
        age: null,
        disappearedAt: null,
        description: null,
        additionalInfo: null,
        profile: EMPTY_MISSION_PROFILE,
      },
      rallyPoint: { type: 'Point' as const, coordinates: [35.13, 31.78] as [number, number] },
      lkp: {
        position: { type: 'Point' as const, coordinates: [35.137, 31.769] as [number, number] },
        observedAt: lkp.observedAt,
      },
      commanderId: commander.userId,
    };
    const a = await createMission(ctx.db, input, random);
    const b = await createMission(ctx.db, input, random);
    expect(a.joinCode).toBe('AA-AAA');
    expect(b.joinCode).not.toBe(a.joinCode);
  });
});

describe('missing person photo', () => {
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
    const created = await inject({ method: 'POST', url: '/api/missions', payload: { name: 'מסע', rallyPoint, lkp } });
    missionId = Mission.parse(created.json()).id;
  });
  afterAll(() => ctx.close());

  const upload = (payload: Buffer, contentType: string, as = inject) =>
    as({ method: 'PUT', url: `/api/missions/${missionId}/photo`, payload, headers: { 'content-type': contentType } });

  it('replaces the photo of a paused mission', async () => {
    await ctx.db.update(missions).set({ status: 'paused' }).where(eq(missions.id, missionId));
    const res = await upload(PNG, 'image/png');
    expect(res.statusCode).toBe(200);
    expect(Mission.parse(res.json()).missingPerson.photoUrl).not.toBeNull();
  });

  it('starts without a photo', async () => {
    const mission = Mission.parse((await inject({ method: 'GET', url: `/api/missions/${missionId}` })).json());
    expect(mission.missingPerson.photoUrl).toBeNull();
    const photo = await inject({ method: 'GET', url: `/api/missions/${missionId}/photo` });
    expect(photo.statusCode).toBe(404);
  });

  it('stores a photo and serves it in the mission details', async () => {
    const res = await upload(PNG, 'image/png');
    expect(res.statusCode).toBe(200);
    const photoUrl = Mission.parse(res.json()).missingPerson.photoUrl;
    expect(photoUrl?.startsWith(`/api/missions/${missionId}/photo?v=`)).toBe(true);

    const listed = MissionList.parse((await inject({ method: 'GET', url: '/api/missions' })).json());
    expect(listed[0]?.missingPerson.photoUrl).toBe(photoUrl);

    const photo = await inject({ method: 'GET', url: photoUrl ?? '' });
    expect(photo.statusCode).toBe(200);
    expect(photo.headers['content-type']).toBe('image/png');
    expect(photo.rawPayload.equals(PNG)).toBe(true);
    const [row] = await ctx.db.select().from(missionPhotos);
    expect((await ctx.photos.get(missionPhotoKey(missionId, row?.updatedAt ?? new Date(0))))?.data.equals(PNG)).toBe(
      true,
    );
  });

  it('answers 500 and keeps the old photo when the bucket fails', async () => {
    await upload(PNG, 'image/png');
    const failing = vi.spyOn(ctx.photos, 'put').mockRejectedValueOnce(new Error('bucket down'));
    const res = await upload(JPEG, 'image/jpeg');
    failing.mockRestore();
    expect(res.statusCode).toBe(500);
    expect(ApiError.parse(res.json()).error.code).toBe('INTERNAL_ERROR');
    const photo = await inject({ method: 'GET', url: `/api/missions/${missionId}/photo` });
    expect(photo.headers['content-type']).toBe('image/png');
  });

  it('still serves the old photo when saving fails after the new one reached the bucket', async () => {
    await upload(PNG, 'image/png');
    const put = ctx.photos.put.bind(ctx.photos);
    const failing = vi.spyOn(ctx.photos, 'put').mockImplementationOnce(async (key, photo) => {
      await put(key, photo);
      throw new Error('the transaction fails after the upload');
    });
    expect((await upload(JPEG, 'image/jpeg')).statusCode).toBe(500);
    failing.mockRestore();
    const photo = await inject({ method: 'GET', url: `/api/missions/${missionId}/photo` });
    expect(photo.rawPayload.equals(PNG)).toBe(true);
  });

  it('replaces the photo with a new version', async () => {
    const first = Mission.parse((await upload(PNG, 'image/png')).json()).missingPerson.photoUrl;
    const second = Mission.parse((await upload(JPEG, 'image/jpeg')).json()).missingPerson.photoUrl;
    expect(second).not.toBe(first);
    const photo = await inject({ method: 'GET', url: `/api/missions/${missionId}/photo` });
    expect(photo.headers['content-type']).toBe('image/jpeg');
  });

  it('rejects a file that is not an image, whatever its declared type', async () => {
    const pdf = await upload(Buffer.from('%PDF-1.7 not an image'), 'image/png');
    expect(pdf.statusCode).toBe(415);
    expect(ApiError.parse(pdf.json()).error.code).toBe('UNSUPPORTED_PHOTO');

    const declaredPdf = await upload(Buffer.from('%PDF-1.7'), 'application/pdf');
    expect(declaredPdf.statusCode).toBe(415);
    expect(ApiError.parse(declaredPdf.json()).error.code).toBe('UNSUPPORTED_PHOTO');
  });

  it('rejects a photo larger than the limit', async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(MAX_PHOTO_BYTES)]);
    const res = await upload(big, 'image/png');
    expect(res.statusCode).toBe(413);
    expect(ApiError.parse(res.json()).error.code).toBe('PHOTO_TOO_LARGE');
  });

  it('shows the photo to searchers in the mission but lets only the commander change it', async () => {
    await upload(PNG, 'image/png');
    const searcher = await signInSearcher(ctx);
    await addParticipant(ctx.db, { missionId, callsign: 1, searcherId: searcher.searcherId });
    const asSearcher = injectAs(ctx, searcher);

    const photo = await asSearcher({ method: 'GET', url: `/api/missions/${missionId}/photo` });
    expect(photo.statusCode).toBe(200);
    expect((await upload(JPEG, 'image/jpeg', asSearcher)).statusCode).toBe(403);
  });

  it('hides the photo of a mission the user has no part in', async () => {
    await upload(PNG, 'image/png');
    const other = injectAs(ctx, await signInCommander(ctx));
    expect((await other({ method: 'GET', url: `/api/missions/${missionId}/photo` })).statusCode).toBe(404);
    expect((await upload(PNG, 'image/png', other)).statusCode).toBe(404);
  });

  it('turns an outsider away before reading the photo', async () => {
    const other = injectAs(ctx, await signInCommander(ctx));
    const big = Buffer.concat([PNG, Buffer.alloc(MAX_PHOTO_BYTES)]);
    // 404, not 413: the access check runs before the body is read.
    expect((await upload(big, 'image/png', other)).statusCode).toBe(404);
  });

  it('lets the browser keep only the current version of the photo, and never sniff it', async () => {
    const photoUrl = Mission.parse((await upload(PNG, 'image/png')).json()).missingPerson.photoUrl ?? '';
    const current = await inject({ method: 'GET', url: photoUrl });
    expect(current.headers['cache-control']).toBe('private, max-age=31536000, immutable');
    expect(current.headers['x-content-type-options']).toBe('nosniff');

    const unversioned = await inject({ method: 'GET', url: `/api/missions/${missionId}/photo` });
    expect(unversioned.headers['cache-control']).toBe('private, no-cache');
    const stale = await inject({ method: 'GET', url: `/api/missions/${missionId}/photo?v=1` });
    expect(stale.headers['cache-control']).toBe('private, no-cache');
  });

  it('keeps the photo of an ended mission as it was', async () => {
    await ctx.db.update(missions).set({ status: 'ended_located' }).where(eq(missions.id, missionId));
    const res = await upload(PNG, 'image/png');
    expect(res.statusCode).toBe(409);
    expect(ApiError.parse(res.json()).error.code).toBe('MISSION_ENDED');
  });
});

describe('rally point', () => {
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
    const created = await inject({ method: 'POST', url: '/api/missions', payload: { name: 'מסע', rallyPoint, lkp } });
    missionId = Mission.parse(created.json()).id;
  });
  afterAll(() => ctx.close());

  const moved = { type: 'Point', coordinates: [35.15, 31.8] };
  const change = (payload: unknown, as = inject, id = missionId) =>
    as({ method: 'PUT', url: `/api/missions/${id}/rally-point`, payload: payload as object });
  const current = async () =>
    Mission.parse((await inject({ method: 'GET', url: `/api/missions/${missionId}` })).json()).rallyPoint;

  it('replaces the rally point; only one stays', async () => {
    const before = Mission.parse((await inject({ method: 'GET', url: `/api/missions/${missionId}` })).json());
    const res = await change({ rallyPoint: moved });
    expect(res.statusCode).toBe(200);
    const mission = Mission.parse(res.json());
    expect(mission.rallyPoint).toEqual(moved);
    expect(await current()).toEqual(moved);
    expect(Date.parse(mission.updatedAt)).toBeGreaterThan(Date.parse(before.updatedAt));

    const again = { type: 'Point', coordinates: [35.2, 31.9] };
    expect(Mission.parse((await change({ rallyPoint: again })).json()).rallyPoint).toEqual(again);
    expect(await current()).toEqual(again);
  });

  it.each([
    ['latitude above 90', { rallyPoint: { type: 'Point', coordinates: [35, 91] } }],
    ['longitude above 180', { rallyPoint: { type: 'Point', coordinates: [181, 31] } }],
    ['longitude below -180', { rallyPoint: { type: 'Point', coordinates: [-181, 31] } }],
    ['text coordinates', { rallyPoint: { type: 'Point', coordinates: ['35', '31'] } }],
    ['no body', undefined],
    ['a polygon', { rallyPoint: { type: 'Polygon', coordinates: [[[0, 0]]] } }],
    ['one coordinate', { rallyPoint: { type: 'Point', coordinates: [35] } }],
  ])('rejects %s and keeps the point', async (_name, payload) => {
    const res = await change(payload);
    expect(res.statusCode).toBe(400);
    expect(ApiError.parse(res.json()).error.code).toBe('VALIDATION_ERROR');
    expect(await current()).toEqual(rallyPoint);
  });

  it('lets only the mission commander change it', async () => {
    const searcher = await signInSearcher(ctx);
    const outsider = await signInSearcher(ctx);
    const other = await signInCommander(ctx);
    await addParticipant(ctx.db, { missionId, callsign: 1, searcherId: searcher.searcherId });

    expect((await change({ rallyPoint: moved }, injectAs(ctx, searcher))).statusCode).toBe(403);
    expect((await change({ rallyPoint: moved }, injectAs(ctx, outsider))).statusCode).toBe(404);
    expect((await change({ rallyPoint: moved }, injectAs(ctx, other))).statusCode).toBe(404);
    const res = await ctx.app.inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/rally-point`,
      payload: { rallyPoint: moved },
    });
    expect(res.statusCode).toBe(401);
    expect(await current()).toEqual(rallyPoint);
  });

  it('answers 400 for a malformed id and 404 for an unknown one', async () => {
    expect((await change({ rallyPoint: moved }, inject, 'not-a-uuid')).statusCode).toBe(400);
    const unknown = await change({ rallyPoint: moved }, inject, '00000000-0000-4000-8000-000000000000');
    expect(unknown.statusCode).toBe(404);
  });

  it.each(['ended_located', 'ended_stopped'] as const)('refuses a mission that is %s', async (status) => {
    await ctx.db.update(missions).set({ status }).where(eq(missions.id, missionId));
    const res = await change({ rallyPoint: moved });
    expect(res.statusCode).toBe(409);
    expect(ApiError.parse(res.json()).error.code).toBe('MISSION_ENDED');
    expect(await current()).toEqual(rallyPoint);
  });

  it('allows a paused mission', async () => {
    await ctx.db.update(missions).set({ status: 'paused' }).where(eq(missions.id, missionId));
    expect((await change({ rallyPoint: moved })).statusCode).toBe(200);
    expect(await current()).toEqual(moved);
  });

  it('shows the new point to a searcher who fetches the mission later', async () => {
    const searcher = await signInSearcher(ctx);
    await addParticipant(ctx.db, { missionId, callsign: 1, searcherId: searcher.searcherId });
    await change({ rallyPoint: moved });
    const res = await injectAs(ctx, searcher)({ method: 'GET', url: `/api/missions/${missionId}` });
    expect(Mission.parse(res.json()).rallyPoint).toEqual(moved);
  });
});
