import { beforeEach, describe, expect, it } from 'vitest';
import { useUndeliveredStore } from '.';
import { useSession } from '../../state/session';
import { makeSos } from '../fixtures';

const store = () => useUndeliveredStore.getState();

beforeEach(() => useUndeliveredStore.setState(useUndeliveredStore.getInitialState()));

describe('undelivered SOS store', () => {
  it('keeps the failure of a send until it is delivered', () => {
    store().start('a', []);
    store().fail('a', 'offline');
    expect(store().failure).toBe('offline');
    store().delivered('a');
    expect(store()).toMatchObject({ failure: null, unanswered: false });
  });

  it('gives a retry after an unanswered send no list to compare with, also after it was closed', () => {
    const list = [makeSos()];
    store().start('a', list);
    expect(store().before).toBe(list);
    store().fail('a', 'offline');
    store().dismiss();
    expect(store().failure).toBeNull();
    store().start('a', list);
    expect(store().before).toBeUndefined();
  });

  it('forgets the failure of another searcher or mission, and ignores one that comes late', () => {
    store().start('a', []);
    store().fail('a', 'offline');
    store().start('b', []);
    expect(store()).toMatchObject({ failure: null, before: [] });
    store().fail('a', 'refused');
    expect(store().failure).toBeNull();
    store().start('b', []);
    store().delivered('a');
    store().fail('b', 'offline');
    expect(store().failure).toBe('offline');
    store().delivered('b');
    store().fail('b', 'offline');
    expect(store().failure).toBeNull();
  });

  it('is forgotten on sign-out', () => {
    useSession.setState({ token: 't1' });
    store().start('a', []);
    store().fail('a', 'offline');
    useSession.setState({ token: null });
    expect(store()).toMatchObject({ key: null, failure: null });
  });
});
