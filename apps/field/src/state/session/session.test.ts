import type { OwnParticipation } from '@trace/schemas';
import { saveStep, savedSteps } from '../../offline/store';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSession } from '.';
import { enqueue, pendingCount } from '../../outbox';
import { setItemAsync, secureStoreItems } from '../../test/secureStore';
import { useNotificationCenter } from '../../notifications/center';
import { forgetRestored, restoreNotifications, startPersisting } from '../../notifications/persistence';
import { loadSavedMission, saveMission } from '../savedMission';
import { taskStatusAt } from '../../tracking/taskIntervals';
import { appendRoute, routeForSos } from '../../routeLog';

describe('useSession', () => {
  beforeEach(() => useSession.setState(useSession.getInitialState()));

  it('starts signed out, outside any mission and not restored', () => {
    expect(useSession.getState()).toMatchObject({ token: null, missionId: null, restored: false });
  });

  it('restores the token saved on the device', async () => {
    secureStoreItems.set('trace.session-token', 't1');
    await useSession.getState().restore();
    expect(useSession.getState()).toMatchObject({ token: 't1', restored: true });
  });

  it('restores to signed out when nothing is saved', async () => {
    await useSession.getState().restore();
    expect(useSession.getState()).toMatchObject({ token: null, restored: true });
  });

  it('keeps the token in memory and on the device when signing in', async () => {
    await useSession.getState().signIn('t1');
    expect(useSession.getState()).toMatchObject({ token: 't1', restored: true });
    expect(secureStoreItems.get('trace.session-token')).toBe('t1');
  });

  it('keeps a new sign-in when the saved token is read afterwards', async () => {
    secureStoreItems.set('trace.session-token', 'old');
    await useSession.getState().signIn('new');
    await useSession.getState().restore();
    expect(useSession.getState().token).toBe('new');
  });

  it('forgets the token and the mission on the device and in memory when signing out', async () => {
    await useSession.getState().signIn('t1');
    useSession.getState().setMissionId('m1');

    await useSession.getState().signOut();
    expect(useSession.getState()).toMatchObject({ token: null, missionId: null });
    expect(secureStoreItems.has('trace.session-token')).toBe(false);
  });

  it('empties the outbox at sign-out, so the next person on the phone sends nothing of theirs', async () => {
    await enqueue({ kind: 'track-point', missionId: 'm1', payloads: [1, 2] });
    await useSession.getState().signOut();
    expect(await pendingCount()).toBe(0);
  });

  it('drops the offline packages at sign-out, so the next person on the phone cannot read the missing person', async () => {
    await saveStep('m1', 'mission', { json: {} });
    await useSession.getState().signOut();
    expect(await savedSteps('m1')).toEqual([]);
  });

  describe('the route kept for an SOS (decision 103)', () => {
    const fix = { coords: { latitude: 31.78, longitude: 35.13, accuracy: 5 }, timestamp: Date.now() - 1000 };
    const searching = {
      id: 'p1',
      callsign: 7,
      status: 'assigned' as const,
      polygonId: 'a',
      taskStatus: 'searching' as const,
    };

    it('goes at sign-out', async () => {
      await appendRoute('m1', [fix]);
      await useSession.getState().signOut();
      expect(await routeForSos('m1')).toEqual([]);
    });

    it('goes when the searcher leaves the mission', async () => {
      await appendRoute('m1', [fix]);
      useSession.getState().setMissionId(null);
      await vi.waitFor(async () => expect(await routeForSos('m1')).toEqual([]));
    });

    it('goes when the activity ends, and stays while it goes on', async () => {
      useSession.getState().enterMission('m1', searching);
      await appendRoute('m1', [fix]);
      useSession.getState().updateParticipation({ ...searching, taskStatus: 'paused' });
      expect(await routeForSos('m1')).toHaveLength(1);
      useSession.getState().updateParticipation({ ...searching, status: 'ended', polygonId: null, taskStatus: null });
      await vi.waitFor(async () => expect(await routeForSos('m1')).toEqual([]));
    });
  });

  it('still signs in when the device refuses to store the token', async () => {
    setItemAsync.mockRejectedValueOnce(new Error('too large'));
    await useSession.getState().signIn('t1');
    expect(useSession.getState().token).toBe('t1');
  });

  it('notes an assignment, then a move, and not a change of task in the same polygon', () => {
    const available = { id: 'p1', callsign: 7, status: 'available' as const, polygonId: null, taskStatus: null };
    useSession.getState().enterMission('m1', available);
    useSession
      .getState()
      .updateParticipation({ ...available, status: 'assigned', polygonId: 'a', taskStatus: 'ready' });
    expect(useSession.getState().assignmentNotice).toEqual({ kind: 'assigned', polygonId: 'a' });

    useSession
      .getState()
      .updateParticipation({ ...available, status: 'assigned', polygonId: 'b', taskStatus: 'ready' });
    expect(useSession.getState().assignmentNotice).toEqual({ kind: 'moved', polygonId: 'b' });

    useSession.getState().dismissAssignmentNotice();
    useSession
      .getState()
      .updateParticipation({ ...available, status: 'assigned', polygonId: 'b', taskStatus: 'searching' });
    expect(useSession.getState().assignmentNotice).toBeNull();
  });

  describe('the assignment notice', () => {
    const ready: OwnParticipation = { id: 'p1', callsign: 7, status: 'assigned', polygonId: 'a', taskStatus: 'ready' };
    const notice = () => useSession.getState().assignmentNotice;
    const update = (change: Partial<OwnParticipation>) =>
      useSession.getState().updateParticipation({ ...ready, ...change });

    it('goes away once the task leaves "ready", so an old "moved" does not stay', () => {
      useSession.getState().enterMission('m1', { ...ready, status: 'available', polygonId: null, taskStatus: null });
      update({ polygonId: 'a' });
      update({ polygonId: 'b' });
      expect(notice()).toEqual({ kind: 'moved', polygonId: 'b' });
      update({ polygonId: 'b', taskStatus: 'searching' });
      expect(notice()).toBeNull();
    });

    it('stays while the task is still "ready" and gives way when the searcher is no longer assigned', () => {
      useSession.getState().enterMission('m1', { ...ready, status: 'available', polygonId: null, taskStatus: null });
      update({});
      update({ taskStatus: 'ready' });
      expect(notice()).toEqual({ kind: 'assigned', polygonId: 'a' });
      update({ status: 'available', polygonId: null, taskStatus: null });
      expect(notice()).toEqual({ kind: 'unassigned', polygonId: null });
    });

    it('notes that the search was resumed when the task goes from paused back to ready in the same polygon', () => {
      useSession.getState().enterMission('m1', { ...ready, taskStatus: 'paused' });
      update({ taskStatus: 'ready' });
      expect(notice()).toEqual({ kind: 'resumed', polygonId: 'a' });
      update({ taskStatus: 'searching' });
      expect(notice()).toBeNull();
    });

    it('says nothing for a personal pause and resume, and not for a move out of a paused task', () => {
      useSession.getState().enterMission('m1', { ...ready, taskStatus: 'searching' });
      update({ taskStatus: 'paused' });
      update({ taskStatus: 'searching' });
      expect(notice()).toBeNull();
      update({ taskStatus: 'paused' });
      update({ polygonId: 'b', taskStatus: 'ready' });
      expect(notice()).toEqual({ kind: 'moved', polygonId: 'b' });
    });

    it('notes a polygon taken away, and keeps the note while the searcher waits', () => {
      update({});
      update({ status: 'available', polygonId: null, taskStatus: null });
      expect(notice()).toEqual({ kind: 'unassigned', polygonId: null });
      update({ status: 'available', polygonId: null, taskStatus: null });
      expect(notice()).toEqual({ kind: 'unassigned', polygonId: null });
      update({ polygonId: 'b' });
      expect(notice()).toEqual({ kind: 'assigned', polygonId: 'b' });
    });

    it('notes the end by the commander, but not one the searcher ended themselves', () => {
      useSession.getState().enterMission('m1', ready);
      useSession.getState().setSelfFinishing(true);
      update({ status: 'ended', polygonId: null, taskStatus: null });
      expect(notice()).toBeNull();

      useSession.getState().enterMission('m1', ready);
      expect(useSession.getState().selfFinishing).toBe(false);
      update({ status: 'ended', polygonId: null, taskStatus: null });
      expect(notice()).toEqual({ kind: 'ended', polygonId: null });
    });

    it('forgets that the searcher is finishing when they leave the mission or sign out', async () => {
      useSession.getState().setSelfFinishing(true);
      useSession.getState().setMissionId('m2');
      expect(useSession.getState().selfFinishing).toBe(false);
      useSession.getState().setSelfFinishing(true);
      await useSession.getState().signOut();
      expect(useSession.getState().selfFinishing).toBe(false);
    });
  });

  it('tracks only while Searching: not when ready after a move, paused or ended', () => {
    const assigned = {
      id: 'p1',
      callsign: 7,
      status: 'assigned' as const,
      polygonId: 'a',
      taskStatus: 'ready' as const,
    };
    useSession.getState().enterMission('m1', assigned);
    useSession.getState().updateParticipation(assigned);
    expect(useSession.getState().tracking).toBe(false);

    useSession.getState().updateParticipation({ ...assigned, taskStatus: 'searching' });
    expect(useSession.getState().tracking).toBe(true);
    useSession.getState().updateParticipation({ ...assigned, taskStatus: 'paused' });
    expect(useSession.getState().tracking).toBe(false);
    useSession.getState().updateParticipation({ ...assigned, taskStatus: 'searching' });
    useSession.getState().updateParticipation({ ...assigned, polygonId: 'b', taskStatus: 'ready' });
    expect(useSession.getState().tracking).toBe(false);
    useSession.getState().updateParticipation({ ...assigned, polygonId: 'b', taskStatus: 'finished' });
    expect(useSession.getState().tracking).toBe(false);

    useSession.getState().updateParticipation({ ...assigned, status: 'ended', taskStatus: null });
    expect(useSession.getState().tracking).toBe(false);
  });

  it('notes when the commander ended the participation, and stops tracking', () => {
    const searching = {
      id: 'p1',
      callsign: 7,
      status: 'assigned' as const,
      polygonId: 'a',
      taskStatus: 'searching' as const,
    };
    useSession.getState().enterMission('m1', searching);
    useSession.getState().updateParticipation({ ...searching, status: 'ended', polygonId: null, taskStatus: null });
    expect(useSession.getState()).toMatchObject({ tracking: false, assignmentNotice: { kind: 'ended' } });
  });

  it('clears the out-of-polygon warning when the searcher stops Searching or moves to another polygon (UC-S04)', () => {
    const searching = {
      id: 'p1',
      callsign: 7,
      status: 'assigned' as const,
      polygonId: 'a',
      taskStatus: 'searching' as const,
    };
    useSession.getState().enterMission('m1', searching);
    useSession.getState().setOutsidePolygon(true);
    useSession.getState().updateParticipation(searching);
    expect(useSession.getState().outsidePolygon).toBe(true);
    useSession.getState().updateParticipation({ ...searching, taskStatus: 'paused' });
    expect(useSession.getState().outsidePolygon).toBe(false);
    useSession.getState().setOutsidePolygon(true);
    useSession.getState().updateParticipation({ ...searching, polygonId: 'b' });
    expect(useSession.getState().outsidePolygon).toBe(false);
  });

  it('does not track a paused searcher who joins again', () => {
    useSession
      .getState()
      .enterMission('m1', { id: 'p1', callsign: 7, status: 'assigned', polygonId: 'a', taskStatus: 'paused' });
    expect(useSession.getState().tracking).toBe(false);
  });

  it('enters the joined mission with the participation and drops the join link code', () => {
    const participation = { id: 'p1', callsign: 7, status: 'available' as const, polygonId: null, taskStatus: null };
    useSession.getState().setPendingJoinCode('K7-4Q2');
    useSession.getState().enterMission('m1', participation);

    expect(useSession.getState()).toMatchObject({ missionId: 'm1', participation, pendingJoinCode: null });
  });

  it('remembers when the task status changed, so a fix is labelled by its recording time', () => {
    vi.useFakeTimers();
    try {
      const base = { id: 'p1', callsign: 7, status: 'assigned' as const, polygonId: 'a' };
      vi.setSystemTime(1000);
      useSession.getState().enterMission('m1', { ...base, taskStatus: 'searching' });
      vi.setSystemTime(2000);
      useSession.getState().updateParticipation({ ...base, taskStatus: 'paused' });
      vi.setSystemTime(3000);
      useSession.getState().updateParticipation({ ...base, taskStatus: 'searching' });
      expect([taskStatusAt(1500), taskStatusAt(2500), taskStatusAt(3500)]).toEqual([
        'searching',
        'paused',
        'searching',
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  describe('restoring the mission after a restart (UC-F16)', () => {
    const searching = {
      id: 'p1',
      callsign: 7,
      status: 'assigned' as const,
      polygonId: 'a',
      taskStatus: 'searching' as const,
    };
    const validId = { ...searching, id: '6f1c5b3e-8d0a-4e57-9a43-0b0f5a1a2c11', polygonId: null, taskStatus: null };

    it('saves the mission when the searcher joins and when the server changes the participation', async () => {
      const participation = { ...validId, status: 'available' as const };
      useSession.getState().enterMission('m1', participation);
      useSession.getState().updateParticipation({ ...participation, status: 'assigned', polygonId: validId.id });
      expect(await loadSavedMission()).toMatchObject({ missionId: 'm1', participation: { status: 'assigned' } });
    });

    it('restores the mission, the participation and tracking of a searcher who was searching', async () => {
      const participation = {
        ...validId,
        status: 'assigned' as const,
        polygonId: validId.id,
        taskStatus: 'searching' as const,
      };
      await saveMission('m1', participation);
      secureStoreItems.set('trace.session-token', 't1');
      await useSession.getState().restore();
      expect(useSession.getState()).toMatchObject({ token: 't1', missionId: 'm1', participation, tracking: true });
    });

    it('does not track a restored searcher who has not started the search', async () => {
      await saveMission('m1', { ...validId, status: 'available' });
      secureStoreItems.set('trace.session-token', 't1');
      await useSession.getState().restore();
      expect(useSession.getState()).toMatchObject({ missionId: 'm1', tracking: false });
    });

    it('does not restore a mission without a token, but keeps it in case the token could only not be read this time', async () => {
      await saveMission('m1', validId);
      await useSession.getState().restore();
      expect(useSession.getState()).toMatchObject({ token: null, missionId: null, participation: null });
      expect(await loadSavedMission()).toMatchObject({ missionId: 'm1' });
    });

    it('keeps the mission a join made meanwhile over the saved one', async () => {
      await saveMission('m1', validId);
      secureStoreItems.set('trace.session-token', 't1');
      const restoring = useSession.getState().restore();
      useSession.getState().enterMission('m2', validId);
      await restoring;
      expect(useSession.getState().missionId).toBe('m2');
    });

    it('forgets the saved mission when the searcher leaves it or signs out', async () => {
      useSession.getState().enterMission('m1', validId);
      useSession.getState().setMissionId(null);
      expect(await loadSavedMission()).toBeNull();
      useSession.getState().enterMission('m1', validId);
      await useSession.getState().signOut();
      expect(await loadSavedMission()).toBeNull();
    });

    it('forgets the saved notifications when the searcher leaves the mission or signs out', async () => {
      const stop = startPersisting();
      for (const leave of [() => useSession.getState().setMissionId(null), () => useSession.getState().signOut()]) {
        useNotificationCenter.setState(useNotificationCenter.getInitialState());
        forgetRestored();
        useSession.getState().enterMission('m1', validId);
        await restoreNotifications('m1');
        const note = {
          id: 'a',
          kind: 'lkp',
          title: 't',
          text: 'x',
          href: null,
          occurredAt: '2026-12-04T10:00:00.000Z',
        } as const;
        useNotificationCenter.getState().add(note);
        await new Promise((resolve) => setTimeout(resolve, 20));
        await leave();
        useNotificationCenter.setState(useNotificationCenter.getInitialState());
        forgetRestored();
        await restoreNotifications('m1');
        expect(useNotificationCenter.getState().items).toEqual([]);
      }
      stop();
    });

    it('does not suppose a participation for a mission without one', () => {
      useSession.getState().setMissionId('m3');
      expect(useSession.getState()).toMatchObject({ missionId: 'm3', participation: null });
    });
  });
});
