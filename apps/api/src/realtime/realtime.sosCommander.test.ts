import { Sos } from '@trace/schemas';
import { describe, expect, it } from 'vitest';
import { addParticipant, injectAs, signInCommander, signInSearcher } from '../testing';
import { setupRealtime } from './fixtures';

describe('realtime', () => {
  const rt = setupRealtime();
  const { socketFor, connect, join, record, settle, createMissionAs } = rt;

  describe('SOS of a mission the commander has not joined', () => {
    const setup = async () => {
      const commander = await signInCommander(rt.ctx);
      const other = await signInCommander(rt.ctx);
      const mission = await createMissionAs(commander);
      const sender = await signInSearcher(rt.ctx);
      await addParticipant(rt.ctx.db, { missionId: mission.id, callsign: 1, searcherId: sender.searcherId });
      const activate = () =>
        injectAs(rt.ctx, sender)({ method: 'POST', url: `/api/missions/${mission.id}/sos`, payload: {} });
      return { commander, other, mission, activate };
    };

    it('reaches the commander at once, with no mission joined, and on close', async () => {
      const { commander, mission, activate } = await setup();
      const socket = socketFor(commander);
      await connect(socket);
      const events = record(socket);
      const res = await activate();
      const sos = Sos.parse(res.json());
      await settle();
      expect(events).toEqual([{ type: 'sos.saved', missionId: mission.id, sos }]);

      await injectAs(rt.ctx, commander)({ method: 'POST', url: `/api/missions/${mission.id}/sos/${sos.id}/close` });
      await settle();
      expect(events.map((e) => e.type)).toEqual(['sos.saved', 'sos.saved']);
    });

    it('does not reach another commander, and sends nothing else to a commander who joined no mission', async () => {
      const { commander, other, mission, activate } = await setup();
      const mine = socketFor(commander);
      const theirs = socketFor(other);
      await Promise.all([connect(mine), connect(theirs)]);
      const mineEvents = record(mine);
      const theirEvents = record(theirs);
      await activate();
      await injectAs(
        rt.ctx,
        commander,
      )({
        method: 'PUT',
        url: `/api/missions/${mission.id}/rally-point`,
        payload: { type: 'Point', coordinates: [35.2, 31.8] },
      });
      await settle();
      expect(theirEvents).toEqual([]);
      expect(mineEvents.map((e) => e.type)).toEqual(['sos.saved']);
    });

    it('sends it once to a commander who also joined the mission', async () => {
      const { commander, mission, activate } = await setup();
      const socket = socketFor(commander);
      await connect(socket);
      expect(await join(socket, mission.id)).toEqual({ ok: true });
      const events = record(socket);
      await activate();
      await settle();
      expect(events.filter((e) => e.type === 'sos.saved')).toHaveLength(1);
    });

    it('does not reach a searcher through the commander room', async () => {
      const { mission, activate } = await setup();
      const outsider = await signInSearcher(rt.ctx);
      const socket = socketFor(outsider);
      await connect(socket);
      const events = record(socket);
      await activate();
      await settle();
      expect(events).toEqual([]);
      expect(mission.id).toBeTruthy();
    });
  });
});
