import { Mission } from '@trace/schemas';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { timelineEvents } from '../db/schema';
import { createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../testing';
import { lockMission } from './lockMission';

const WAIT_MS = 1500;

describe('lockMission', () => {
  let ctx: TestContext;
  let mission: Mission;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());

  beforeEach(async () => {
    await resetDb(ctx.db);
    const commander = injectAs(ctx, await signInCommander(ctx));
    mission = Mission.parse(
      (
        await commander({
          method: 'POST',
          url: '/api/missions',
          payload: {
            name: 'מסע',
            rallyPoint: { type: 'Point', coordinates: [35.13, 31.78] },
            lkp: {
              position: { type: 'Point', coordinates: [35.137, 31.769] },
              observedAt: '2026-10-03T13:05:00+03:00',
            },
          },
        })
      ).json(),
    );
  });

  it('does not wait for a transaction that only references the mission, so the two cannot deadlock (#373)', async () => {
    let release!: () => void;
    const released = new Promise<void>((resolve) => (release = resolve));
    let inserted!: () => void;
    const insertedEvent = new Promise<void>((resolve) => (inserted = resolve));

    // Writes a timeline event: its foreign key takes a shared lock on the mission row until the commit.
    const writer = ctx.db.transaction(async (tx) => {
      await tx.insert(timelineEvents).values({
        missionId: mission.id,
        type: 'mission.paused',
        actor: { kind: 'system' },
        subject: { kind: 'mission' },
      });
      inserted();
      await released;
    });
    await insertedEvent;

    const locker = ctx.db.transaction((tx) =>
      lockMission(tx, mission.id, { allowed: () => true, refusal: () => new Error('refused') as never }),
    );
    const outcome = await Promise.race([
      locker.then(() => 'locked'),
      new Promise((resolve) => setTimeout(() => resolve('waiting'), WAIT_MS)),
    ]);
    release();
    await Promise.all([writer, locker]);
    expect(outcome).toBe('locked');
  });
});
