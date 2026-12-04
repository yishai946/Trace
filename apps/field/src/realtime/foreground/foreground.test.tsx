import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useMissionLive } from '..';
import { missionKeys } from '../../mission/queries';
import { useSession } from '../../state/session';
import { onForeground } from '.';

const appState = vi.hoisted(() => ({ listeners: new Set<(state: string) => void>() }));
vi.mock('react-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  AppState: {
    addEventListener: (_type: string, listener: (state: string) => void) => {
      appState.listeners.add(listener);
      return { remove: () => appState.listeners.delete(listener) };
    },
  },
}));
vi.mock('socket.io-client', () => ({
  io: () => ({ on: vi.fn(), emit: vi.fn(), disconnect: vi.fn(), connect: vi.fn() }),
}));
vi.mock('../../tracking', () => ({ syncOutbox: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../../offline/store', () => ({ clearOfflinePackages: vi.fn().mockResolvedValue(undefined) }));
vi.mock('../../offline/refreshPackage', () => ({ requestOfflineRefresh: vi.fn().mockResolvedValue(undefined) }));

const missionId = '00000000-0000-4000-8000-000000000001';
const change = (state: string) => act(() => appState.listeners.forEach((listener) => listener(state)));

describe('onForeground', () => {
  beforeEach(() => appState.listeners.clear());

  it('calls back when the app becomes active, not when it goes to the background, and stops on request', () => {
    const onActive = vi.fn();
    const stop = onForeground(onActive);
    change('background');
    change('inactive');
    expect(onActive).not.toHaveBeenCalled();
    change('active');
    expect(onActive).toHaveBeenCalledTimes(1);
    stop();
    change('active');
    expect(onActive).toHaveBeenCalledTimes(1);
  });
});

describe('useMissionLive in the foreground', () => {
  beforeEach(() => {
    appState.listeners.clear();
    useSession.setState({ ...useSession.getInitialState(), token: 't1', restored: true, missionId });
  });

  const live = () => {
    const queryClient = new QueryClient();
    queryClient.setQueryData(missionKeys.messages(missionId), []);
    queryClient.setQueryData(missionKeys.sos(missionId), []);
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    return { queryClient, ...renderHook(() => useMissionLive(), { wrapper }) };
  };
  const stale = (queryClient: QueryClient, key: readonly unknown[]) => queryClient.getQueryState(key)?.isInvalidated;

  it('reads the mission, messages and SOS again when the app comes back, without waiting for a reconnect', () => {
    const { queryClient } = live();
    expect(stale(queryClient, missionKeys.messages(missionId))).toBe(false);
    change('active');
    expect(stale(queryClient, missionKeys.messages(missionId))).toBe(true);
    expect(stale(queryClient, missionKeys.sos(missionId))).toBe(true);
  });

  it('does not read again for a change to the background, and stops listening when unmounted', () => {
    const { queryClient, unmount } = live();
    change('background');
    expect(stale(queryClient, missionKeys.messages(missionId))).toBe(false);
    unmount();
    expect(appState.listeners.size).toBe(0);
  });
});
