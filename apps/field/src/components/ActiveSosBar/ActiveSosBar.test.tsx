import { QueryClient } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ActiveSosBar } from '.';
import { missionKeys } from '../../mission/queries';
import { assigned, MISSION_ID } from '../../reports/fixtures';
import { makeSos } from '../../sos/fixtures';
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
});

const show = (sos: ReturnType<typeof makeSos>[]) => {
  client.setQueryData(missionKeys.sos(MISSION_ID), sos);
  return render(
    <TestProviders client={client}>
      <ActiveSosBar />
    </TestProviders>,
  );
};

describe('ActiveSosBar', () => {
  it('shows a bar on the other screens while the searcher has an active SOS, and opens the SOS screen', () => {
    show([makeSos({ status: 'active' })]);
    fireEvent.click(screen.getByRole('link', { name: /SOS פעיל/ }));
    expect(push).toHaveBeenCalledWith('/sos', { dangerouslySingular: true });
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
});
