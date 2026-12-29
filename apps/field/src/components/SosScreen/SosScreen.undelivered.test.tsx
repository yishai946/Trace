import { QueryClient } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SosScreen } from '.';
import { assigned, MISSION_ID } from '../../reports/fixtures';
import { makeSos } from '../../sos/fixtures';
import { SOS_HOLD_MS } from '../../sos/useHoldToActivate';
import { useUndeliveredSos } from '../../sos/useUndeliveredSos';
import { useSession } from '../../state/session';
import { TestProviders } from '../../test/providers';

const network = vi.hoisted(() => ({ state: { isConnected: false, isInternetReachable: false } }));
vi.mock('expo-network', () => ({ getNetworkStateAsync: vi.fn(async () => network.state) }));
vi.mock('expo-router', () => ({
  useRouter: () => ({ back: vi.fn() }),
  useIsFocused: () => true,
  useFocusEffect: () => undefined,
}));
vi.mock('../../location/useLiveFix', () => ({ useLiveFix: () => null }));

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const sosButton = () => screen.getByRole('button', { name: /הפעל SOS/ });
const hold = (ms: number) => {
  fireEvent.mouseDown(sosButton());
  act(() => vi.advanceTimersByTime(ms));
};
const view = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  render(<SosScreen />, { wrapper: ({ children }) => <TestProviders client={client}>{children}</TestProviders> });
};

beforeEach(() => {
  useUndeliveredSos.setState(useUndeliveredSos.getInitialState());
  vi.useFakeTimers({ shouldAdvanceTime: true });
  useSession.setState({
    ...useSession.getInitialState(),
    token: 't1',
    restored: true,
    missionId: MISSION_ID,
    participation: assigned,
  });
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: { method?: string }) =>
      init?.method === 'POST' ? json(makeSos(), 201) : json([]),
    ),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('SosScreen after an SOS that was not delivered', () => {
  it('tells the other screens that the SOS was not delivered, until the searcher needs no help (#1209)', async () => {
    network.state = { isConnected: false, isInternetReachable: false };
    view();
    hold(SOS_HOLD_MS);
    await screen.findByRole('alert');
    fireEvent.mouseUp(sosButton());
    expect(screen.getByText('לא נמסר לאף אחד')).toBeInTheDocument();
    expect(screen.queryByText(/^יישלח למנהל/)).toBeNull();
    expect(useUndeliveredSos.getState().failure).not.toBeNull();
    await act(async () => {});
    fireEvent.click(screen.getByRole('button', { name: 'לא צריך עזרה' }));
    await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
    expect(useUndeliveredSos.getState().failure).toBeNull();
    expect(screen.getByText(/^יישלח למנהל/)).toBeInTheDocument();
  });

  it('stops telling them once another try was delivered', async () => {
    network.state = { isConnected: false, isInternetReachable: false };
    view();
    hold(SOS_HOLD_MS);
    await screen.findByRole('alert');
    fireEvent.mouseUp(sosButton());
    network.state = { isConnected: true, isInternetReachable: true };
    await act(async () => {});
    hold(SOS_HOLD_MS);
    expect(await screen.findByLabelText('SOS פעיל')).toBeInTheDocument();
    expect(useUndeliveredSos.getState().failure).toBeNull();
  });
});
