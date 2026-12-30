import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ActiveSosBar } from '.';
import { missionKeys } from '../../mission/queries';
import { assigned, MISSION_ID } from '../../reports/fixtures';
import { sosSendFailure } from '../../sos/sendFailure';
import { makeSos } from '../../sos/fixtures';
import { useUndeliveredSos } from '../../sos/useUndeliveredSos';
import { Screen } from '../Screen';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const push = vi.fn();
const route = vi.hoisted(() => ({ path: '/reports' }));
vi.mock('expo-router', () => ({ useRouter: () => ({ push }), usePathname: () => route.path }));

let client: QueryClient;
beforeEach(() => {
  push.mockClear();
  route.path = '/reports';
  useUndeliveredSos.setState(useUndeliveredSos.getInitialState());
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
});

const show = (sos: ReturnType<typeof makeSos>[]) => {
  client.setQueryData(missionKeys.sos(MISSION_ID), sos);
  return render(
    <TestProviders client={client}>
      <ActiveSosBar />
    </TestProviders>,
  );
};
const undelivered = () => useUndeliveredSos.setState({ key: assigned.id, failure: sosSendFailure(new Error('x')) });

describe('ActiveSosBar', () => {
  it('shows a bar on the other screens while the searcher has an active SOS, and opens the SOS screen', () => {
    show([makeSos({ status: 'active' })]);
    fireEvent.click(screen.getByRole('link', { name: /SOS פעיל/ }));
    expect(push).toHaveBeenCalledWith('/sos', { dangerouslySingular: true });
  });

  it('says on a full screen, such as a report form, that the SOS is active (#1242)', () => {
    route.path = '/report';
    client.setQueryData(missionKeys.sos(MISSION_ID), [makeSos({ status: 'active' })]);
    render(
      <TestProviders client={client}>
        <Screen title="דיווח חדש" form>
          {null}
        </Screen>
      </TestProviders>,
    );
    expect(screen.getByRole('link', { name: /SOS פעיל/ })).toBeInTheDocument();
  });

  it('shows nothing without an active SOS of the searcher', () => {
    show([makeSos({ status: 'closed', closedAt: '2026-10-03T17:10:00.000Z' })]);
    expect(screen.queryByText(/SOS פעיל/)).toBeNull();
  });

  it('shows nothing on the SOS screen itself', () => {
    route.path = '/sos';
    show([makeSos({ status: 'active' })]);
    expect(screen.queryByText(/SOS פעיל/)).toBeNull();
  });

  it('leaves the map of an assigned searcher to say it, but stays on the map of one who waits (#1151)', () => {
    route.path = '/map';
    const { unmount } = show([makeSos({ status: 'active' })]);
    expect(screen.queryByText(/SOS פעיל/)).toBeNull();
    unmount();
    useSession.setState({ participation: { ...assigned, status: 'available', polygonId: null, taskStatus: null } });
    show([makeSos({ status: 'active' })]);
    expect(screen.getByRole('link', { name: /SOS פעיל/ })).toBeInTheDocument();
  });

  it.each(['/map', '/reports'])(
    'says on %s that the SOS was not delivered, and leads to another try (#1209)',
    (path) => {
      route.path = path;
      undelivered();
      show([]);
      fireEvent.click(screen.getByRole('link', { name: /ה-SOS לא נמסר/ }));
      expect(push).toHaveBeenCalledWith('/sos', { dangerouslySingular: true });
    },
  );

  it('does not say it on the SOS screen, which does, nor once an SOS is active', () => {
    undelivered();
    const { unmount } = show([makeSos({ status: 'active' })]);
    expect(screen.queryByText(/לא נמסר/)).toBeNull();
    unmount();
    route.path = '/sos';
    show([]);
    expect(screen.queryByText(/לא נמסר/)).toBeNull();
  });

  it('offers no other try when it cannot work', () => {
    useUndeliveredSos.setState({ key: assigned.id, failure: 'ended' });
    show([]);
    expect(screen.queryByText(/נסה שוב/)).toBeNull();
    expect(screen.getByText('התקשר לעזרה')).toBeInTheDocument();
  });

  it('offers only the calls once the activity ended, also for a send that failed for lack of a connection', () => {
    useUndeliveredSos.setState({ key: assigned.id, failure: 'offline' });
    useSession.setState({ participation: { ...assigned, status: 'ended', polygonId: null, taskStatus: null } });
    show([]);
    expect(screen.queryByText(/נסה שוב/)).toBeNull();
    expect(screen.getByText('התקשר לעזרה')).toBeInTheDocument();
  });

  it('is said by a screen over the tabs, and once only by a screen in them', () => {
    undelivered();
    const over = (tabbed: boolean) =>
      render(
        <TestProviders client={client}>
          <Screen title="דיווח שטח" tabbed={tabbed} sos={false}>
            {null}
          </Screen>
        </TestProviders>,
      );
    const { unmount } = over(false);
    expect(screen.getByRole('link', { name: /ה-SOS לא נמסר/ })).toBeInTheDocument();
    unmount();
    over(true);
    expect(screen.queryByText(/לא נמסר/)).toBeNull();
  });

  it('drops it once the SOS shows up from the server, also with the SOS screen closed, as after a restart', async () => {
    useUndeliveredSos.setState({ key: assigned.id, failure: 'offline', unanswered: true });
    show([]);
    act(() => client.setQueryData(missionKeys.sos(MISSION_ID), [makeSos()]));
    await vi.waitFor(() => expect(useUndeliveredSos.getState().failure).toBeNull());
  });
});
