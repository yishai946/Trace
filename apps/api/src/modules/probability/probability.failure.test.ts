import { Mission, ProbabilityResponse } from '@trace/schemas';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createTestApp, injectAs, resetDb, signInCommander, type TestContext } from '../../testing';
import { lkp, rallyPoint } from '../missions/fixtures';
import * as compute from './probability.compute';

describe('a probability calculation that fails (UC-S05)', { timeout: 30_000 }, () => {
  let ctx: TestContext;
  let inject: ReturnType<typeof injectAs>;
  let missionId: string;

  beforeAll(async () => {
    ctx = await createTestApp();
  });
  afterAll(() => ctx.close());
  beforeEach(async () => {
    vi.restoreAllMocks();
    await resetDb(ctx.db);
    inject = injectAs(ctx, await signInCommander(ctx));
    const created = await inject({
      method: 'POST',
      url: '/api/missions',
      payload: { name: 'מסע', missingPerson: { name: 'נועם' }, rallyPoint, lkp },
    });
    missionId = Mission.parse(created.json()).id;
  });

  const setCategory = (lpbCategory: string) =>
    inject({
      method: 'PUT',
      url: `/api/missions/${missionId}/details`,
      payload: { name: 'מסע', missingPerson: { name: 'נועם', profile: { lpbCategory, terrainType: 'dry-mountain' } } },
    });
  const read = async () =>
    ProbabilityResponse.parse((await inject({ method: 'GET', url: `/api/missions/${missionId}/probability` })).json());

  it('keeps the earlier version and says the map was not updated', async () => {
    await setCategory('hiker');
    vi.spyOn(compute, 'computeProbability').mockImplementation(() => {
      throw new Error('boom');
    });
    expect((await setCategory('dementia')).statusCode).toBe(200);
    const response = await read();
    expect(response.status).toBe('not_updated');
    expect(response.map?.version).toBe(1);
  });

  it('is tried again with the next change, and then replaces the failure', async () => {
    await setCategory('hiker');
    const spy = vi.spyOn(compute, 'computeProbability').mockImplementation(() => {
      throw new Error('boom');
    });
    await setCategory('dementia');
    spy.mockRestore();
    await setCategory('child-1-3');
    const response = await read();
    expect(response.status).toBe('ready');
    expect(response.map?.version).toBeGreaterThan(1);
  });

  it('says the map was not updated when the calculation cannot even be queued', async () => {
    await setCategory('hiker');
    ctx.deps.probabilityScheduler = {
      schedule: async () => {
        throw new Error('queue down');
      },
    };
    try {
      await setCategory('dementia');
    } finally {
      ctx.deps.probabilityScheduler = undefined;
    }
    const response = await read();
    expect(response.status).toBe('not_updated');
    expect(response.map?.version).toBe(1);
  });

  it('ignores a failure of inputs that are no longer the current ones', async () => {
    await setCategory('hiker');
    const spy = vi.spyOn(compute, 'computeProbability').mockImplementationOnce(async () => {
      await setCategory('dementia'); // the inputs change while this calculation runs
      throw new Error('boom');
    });
    await setCategory('child-1-3');
    spy.mockRestore();
    const response = await read();
    expect(response.status).toBe('ready');
    expect(response.map?.version).toBeGreaterThan(1);
  });
});
