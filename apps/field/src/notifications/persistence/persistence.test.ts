import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as sqlite from '../../test/sqlite';
import { useSession } from '../../state/session';
import { useNotificationCenter, type FieldNotification } from '../center';
import { clearSavedNotifications, forgetRestored, restoreNotifications, startPersisting } from '.';

const missionId = '00000000-0000-4000-8000-000000000001';
const other = '00000000-0000-4000-8000-000000000002';
const note = (id: string, occurredAt = '2026-12-04T10:00:00.000Z'): FieldNotification => ({
  id,
  kind: 'message',
  title: `t-${id}`,
  text: 'x',
  href: null,
  occurredAt,
});
const center = () => useNotificationCenter.getState();
const settle = () => new Promise((resolve) => setTimeout(resolve, 20));

let stop = () => {};
beforeEach(async () => {
  stop();
  useNotificationCenter.setState(useNotificationCenter.getInitialState());
  useSession.setState({ ...useSession.getInitialState(), token: 't', missionId });
  forgetRestored();
  await clearSavedNotifications();
  stop = startPersisting();
});

/** What a fresh start of the app sees: nothing in memory, the device as it was left. */
async function restart(id = missionId) {
  await settle();
  stop();
  useNotificationCenter.setState(useNotificationCenter.getInitialState());
  forgetRestored();
  stop = startPersisting();
  await restoreNotifications(id);
}

describe('the saved notifications', () => {
  it('come back after a restart, with what was read and the baseline', async () => {
    await restoreNotifications(missionId);
    center().add(note('a'));
    center().add(note('b', '2026-12-04T11:00:00.000Z'));
    center().markRead('a');
    center().setBaseline({ status: 'paused', lkp: null });

    await restart();

    expect(center().items.map((n) => n.id)).toEqual(['b', 'a']);
    expect(center().read).toEqual(['a']);
    expect(center().baseline).toEqual({ status: 'paused', lkp: null });
  });

  it('are not shown in another mission', async () => {
    await restoreNotifications(missionId);
    center().add(note('a'));
    useSession.setState({ missionId: other });
    await restart(other);
    expect(center().items).toEqual([]);
  });

  it('are not written before the saved ones were read, so a new one cannot wipe them', async () => {
    await restoreNotifications(missionId);
    center().add(note('a'));
    await settle();
    stop();
    useNotificationCenter.setState(useNotificationCenter.getInitialState());
    forgetRestored();
    stop = startPersisting();
    center().add(note('fresh'));
    await settle();
    await restoreNotifications(missionId);
    expect(
      center()
        .items.map((n) => n.id)
        .sort(),
    ).toEqual(['a', 'fresh']);
  });

  it('are forgotten when the searcher leaves the mission', async () => {
    await restoreNotifications(missionId);
    center().add(note('a'));
    await settle();
    await clearSavedNotifications();
    await restart();
    expect(center().items).toEqual([]);
  });

  it('are not overwritten when the device could not be read: the next read tries again', async () => {
    await restoreNotifications(missionId);
    center().add(note('a'));
    await settle();
    stop();
    useNotificationCenter.setState(useNotificationCenter.getInitialState());
    forgetRestored();
    const open = vi.spyOn(sqlite, 'openDatabaseAsync').mockRejectedValueOnce(new Error('busy'));
    stop = startPersisting();
    await restoreNotifications(missionId);
    center().add(note('fresh'));
    await settle();
    open.mockRestore();
    await restoreNotifications(missionId);
    expect(
      center()
        .items.map((n) => n.id)
        .sort(),
    ).toEqual(['a', 'fresh']);
  });
});
