import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UndeliveredSosBar } from '.';
import { missionKeys } from '../../mission/queries';
import { assigned, MISSION_ID } from '../../reports/fixtures';
import { makeSos } from '../../sos/fixtures';
import type { SosSendFailure } from '../../sos/sendFailure';
import { sosAttemptKey, useUndeliveredStore } from '../../sos/undeliveredSos';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const push = vi.fn();
const route = vi.hoisted(() => ({ path: '/reports' }));
vi.mock('expo-router', () => ({ useRouter: () => ({ push }), usePathname: () => route.path }));

let client: QueryClient;
beforeEach(() => {
  push.mockClear();
  route.path = '/reports';
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => undefined)),
  );
  useSession.setState({
    ...useSession.getInitialState(),
    token: 't1',
    restored: true,
    missionId: MISSION_ID,
    participation: assigned,
  });
  useUndeliveredStore.setState(useUndeliveredStore.getInitialState());
  client.setQueryData(missionKeys.sos(MISSION_ID), []);
});

const fail = (failure: SosSendFailure = 'offline') => {
  const key = sosAttemptKey(MISSION_ID, assigned.id);
  useUndeliveredStore.getState().start(key, []);
  useUndeliveredStore.getState().fail(key, failure);
};
const show = (root = false) =>
  render(
    <TestProviders client={client}>
      <UndeliveredSosBar root={root} />
    </TestProviders>,
  );
const bar = () => screen.queryByRole('link', { name: /ה-SOS לא נמסר/ });

describe('UndeliveredSosBar', () => {
  it('says the SOS was not delivered and leads to the SOS screen, where to try again and call', () => {
    fail();
    show();
    expect(screen.getByText(/נסה שוב או התקשר/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('link', { name: /ה-SOS לא נמסר/ }));
    expect(push).toHaveBeenCalledWith('/sos', { dangerouslySingular: true });
  });

  it.each([
    ['the server does not allow it', () => fail('forbidden')],
    [
      'the activity has ended',
      () => {
        useSession.setState({ participation: { ...assigned, status: 'ended' } });
        fail();
      },
    ],
  ])('offers only the call when %s', (_name, arrange) => {
    arrange();
    show();
    expect(screen.getByText(/התקשר/)).toBeInTheDocument();
    expect(screen.queryByText(/נסה שוב/)).toBeNull();
  });

  it('goes away when the searcher closes it', () => {
    fail();
    show();
    fireEvent.click(screen.getByRole('button', { name: /סגור את ההודעה/ }));
    expect(bar()).toBeNull();
  });

  it('goes away when the SOS shows up from the server', async () => {
    fail();
    show();
    act(() => client.setQueryData(missionKeys.sos(MISSION_ID), [makeSos()]));
    await vi.waitFor(() => expect(bar()).toBeNull());
    expect(useUndeliveredStore.getState().failure).toBeNull();
  });

  it('shows nothing without a failed send, on the SOS screen, or for another searcher', () => {
    const { unmount } = show();
    expect(bar()).toBeNull();
    unmount();
    fail();
    route.path = '/sos';
    const second = show();
    expect(bar()).toBeNull();
    second.unmount();
    route.path = '/reports';
    useSession.setState({ participation: { ...assigned, id: '00000000-0000-4000-8000-0000000000ff' } });
    show();
    expect(bar()).toBeNull();
  });

  it('shows once: the root one stays off the screens that have their own', () => {
    fail();
    const { unmount } = show(true);
    expect(bar()).toBeNull();
    unmount();
    route.path = '/report';
    show(true);
    expect(bar()).not.toBeNull();
  });
});
