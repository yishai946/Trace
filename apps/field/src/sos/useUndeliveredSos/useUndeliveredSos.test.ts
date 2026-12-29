import { beforeEach, describe, expect, it } from 'vitest';
import { loadSavedSos, saveSos } from '../../state/savedSos';
import { assigned, MISSION_ID } from '../../reports/fixtures';
import { useSession } from '../../state/session';
import { useUndeliveredSos } from '.';

const store = () => useUndeliveredSos.getState();
/** What a restart does: the memory is empty, the device keeps what was written. */
const restart = async () => {
  const saved = await loadSavedSos();
  useUndeliveredSos.setState(useUndeliveredSos.getInitialState());
  await saveSos(saved);
  await store().restore();
};

beforeEach(async () => {
  useUndeliveredSos.setState(useUndeliveredSos.getInitialState());
  await saveSos(null);
});

describe('useUndeliveredSos', () => {
  it('still says a failed send after a restart, with the list it started from (#1222)', async () => {
    store().start('p1', ['old']);
    store().fail('p1', 'refused');
    await restart();
    expect(store()).toMatchObject({ key: 'p1', failure: 'refused', before: ['old'] });
  });

  it('says a send that was not answered before the app closed as not delivered', async () => {
    store().start('p1', []);
    await restart();
    expect(store()).toMatchObject({ failure: 'offline', pending: false });
  });

  it.each([
    ['it was delivered', () => store().delivered('p1')],
    ['the searcher needs no help', () => store().dismiss()],
  ])('says nothing after a restart once %s', async (_name, end) => {
    store().start('p1', []);
    store().fail('p1', 'offline');
    end();
    await restart();
    expect(store().failure).toBeNull();
  });

  it('gives a retry after an unanswered send no list to compare with, also after it was closed', () => {
    store().start('p1', ['a']);
    expect(store().before).toEqual(['a']);
    store().fail('p1', 'offline');
    store().dismiss();
    store().start('p1', ['a']);
    expect(store().before).toBeUndefined();
  });

  it('ignores a late answer of another participation', () => {
    store().start('p1', []);
    store().start('p2', []);
    store().fail('p1', 'refused');
    store().delivered('p1');
    store().fail('p2', 'offline');
    expect(store()).toMatchObject({ key: 'p2', failure: 'offline' });
  });

  it('is forgotten on sign-out, on the device too', async () => {
    store().start('p1', []);
    store().fail('p1', 'offline');
    await useSession.getState().signOut();
    expect(store().failure).toBeNull();
    expect(await loadSavedSos()).toBeNull();
  });

  it('is read back when the session is restored at launch', async () => {
    store().start('p1', []);
    store().fail('p1', 'offline');
    const saved = await loadSavedSos();
    useUndeliveredSos.setState(useUndeliveredSos.getInitialState());
    await saveSos(saved);
    await useSession.getState().restore();
    expect(store().failure).toBe('offline');
  });

  // The server gives a searcher who rejoins the same participation id.
  it.each([
    ['after the activity ended', { ...assigned, status: 'ended' as const }, null],
    ['after leaving the mission', null, null],
    ['while still in it', assigned, 'offline'],
  ])('entering the mission %s', (_name, before, left) => {
    useSession.setState({ missionId: MISSION_ID, participation: before });
    store().start(assigned.id, []);
    store().fail(assigned.id, 'offline');
    useSession.getState().enterMission(MISSION_ID, assigned);
    expect(store().failure).toBe(left);
  });
});
