import { describe, expect, it } from 'vitest';
import { injectAs, signInCommander, signInSearcher } from '../testing';
import { type Client, setupRealtime } from './fixtures';

describe('realtime: the probability map', () => {
  const rt = setupRealtime();

  it('tells the commander of the mission, and no searcher, that a new version is there', async () => {
    const commander = await signInCommander(rt.ctx);
    const searcher = await signInSearcher(rt.ctx);
    const mission = await rt.createMissionAs(commander);
    const [commanderSocket, searcherSocket] = [commander, searcher].map(rt.socketFor) as [Client, Client];
    await Promise.all([commanderSocket, searcherSocket].map(rt.connect));
    expect(await rt.join(commanderSocket, mission.id)).toEqual({ ok: true });
    const seen = rt.record(commanderSocket);
    const missed = rt.record(searcherSocket);

    const res = await injectAs(
      rt.ctx,
      commander,
    )({
      method: 'PUT',
      url: `/api/missions/${mission.id}/details`,
      payload: {
        name: 'מסע',
        missingPerson: { name: 'נועם', profile: { lpbCategory: 'hiker', terrainType: 'dry-mountain' } },
      },
    });
    expect(res.statusCode).toBe(200);
    await rt.settle();
    expect(seen.filter((event) => event.type === 'probability.updated')).toEqual([
      {
        type: 'probability.updated',
        missionId: mission.id,
        version: 1,
        createdAt: expect.any(String),
        updatedAt: expect.any(String),
      },
    ]);
    expect(missed.filter((event) => event.type === 'probability.updated')).toEqual([]);
  });
});
