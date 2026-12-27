import { Mission } from '@trace/schemas';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { missions, terrainLeases } from '../../db/schema';
import { createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';
import { findLease } from './terrain.lease';
import { FAILED_RETRY_AFTER_MS, PENDING_STALE_AFTER_MS, requestMissingTerrain } from './terrain.reconcile';

let ctx: TestContext;
let queued: string[];
let missionId: string;

beforeAll(async () => {
  ctx = await createTestApp();
  ctx.deps.terrainScheduler = { schedule: async (id) => void queued.push(id) };
});
afterAll(() => ctx.close());
beforeEach(async () => {
  await resetDb(ctx.db);
  await ctx.db.execute(sql`truncate terrain_tiles, terrain_osm_chunks, terrain.roads, terrain.water restart identity`);
  const inject = injectAs(ctx, await signInCommander(ctx));
  const created = await inject({ method: 'POST', url: '/api/missions', payload: { name: 'מסע', rallyPoint, lkp } });
  missionId = Mission.parse(created.json()).id;
  queued = [];
});

const setLease = (status: 'pending' | 'ready' | 'failed') =>
  ctx.db
    .update(terrainLeases)
    .set({ status, error: status === 'failed' ? 'Overpass failed (HTTP 429)' : null })
    .where(eq(terrainLeases.missionId, missionId));
const later = (ms: number) => new Date(Date.now() + ms);

describe('asking again for missing terrain', () => {
  it('queues a load for a mission that has no lease', async () => {
    await ctx.db.delete(terrainLeases).where(eq(terrainLeases.missionId, missionId));
    expect(await requestMissingTerrain(ctx.deps)).toBe(1);
    expect(queued).toEqual([missionId]);
    expect(await findLease(ctx.db, missionId)).toMatchObject({ status: 'pending' });
  });

  it('waits before trying a failed load again, then queues it', async () => {
    await setLease('failed');
    expect(await requestMissingTerrain(ctx.deps)).toBe(0);
    expect(await requestMissingTerrain(ctx.deps, later(FAILED_RETRY_AFTER_MS + 1000))).toBe(1);
    expect(queued).toEqual([missionId]);
    expect(await findLease(ctx.db, missionId)).toMatchObject({ status: 'pending', error: null });
  });

  it('queues a load that stayed pending for hours, and leaves a ready one and a recent pending one alone', async () => {
    await setLease('pending');
    expect(await requestMissingTerrain(ctx.deps, later(60_000))).toBe(0);
    expect(await requestMissingTerrain(ctx.deps, later(PENDING_STALE_AFTER_MS + 1000))).toBe(1);
    await setLease('ready');
    expect(await requestMissingTerrain(ctx.deps, later(PENDING_STALE_AFTER_MS * 2))).toBe(0);
  });

  it('leaves an ended mission alone', async () => {
    await ctx.db.delete(terrainLeases).where(eq(terrainLeases.missionId, missionId));
    await ctx.db.update(missions).set({ status: 'ended_stopped' }).where(eq(missions.id, missionId));
    expect(await requestMissingTerrain(ctx.deps)).toBe(0);
    expect(queued).toEqual([]);
  });
});
