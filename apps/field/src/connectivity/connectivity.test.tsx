import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useConnectivity, useConnectivityWatch } from '.';

const platform = vi.hoisted(() => ({ OS: 'android' }));
const network = vi.hoisted(() => ({
  state: { isConnected: true, isInternetReachable: true } as { isConnected?: boolean; isInternetReachable?: boolean },
  listeners: new Set<(state: object) => void>(),
  removed: vi.fn(),
}));
vi.mock('react-native', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  Platform: {
    get OS() {
      return platform.OS;
    },
  },
}));
vi.mock('expo-network', () => ({
  getNetworkStateAsync: vi.fn(async () => network.state),
  addNetworkStateListener: (listener: (state: object) => void) => {
    network.listeners.add(listener);
    return {
      remove: () => {
        network.listeners.delete(listener);
        network.removed();
      },
    };
  },
}));

const emit = (state: object) => act(async () => network.listeners.forEach((listener) => listener(state)));

describe('useConnectivityWatch', () => {
  beforeEach(() => {
    platform.OS = 'android';
    network.state = { isConnected: true, isInternetReachable: true };
    network.listeners.clear();
    network.removed.mockClear();
    useConnectivity.setState(useConnectivity.getInitialState());
  });

  it('knows nothing before the first reading, then reads the state', async () => {
    expect(useConnectivity.getState().online).toBeNull();
    renderHook(() => useConnectivityWatch());
    await act(async () => {});
    expect(useConnectivity.getState().online).toBe(true);
  });

  it('is offline when the phone has no connection', async () => {
    network.state = { isConnected: false, isInternetReachable: false };
    renderHook(() => useConnectivityWatch());
    await act(async () => {});
    expect(useConnectivity.getState().online).toBe(false);
  });

  it('follows the changes, and an unknown internet reachability counts as online', async () => {
    renderHook(() => useConnectivityWatch());
    await act(async () => {});
    await emit({ isConnected: false, isInternetReachable: false });
    expect(useConnectivity.getState().online).toBe(false);
    await emit({ isConnected: true, isInternetReachable: undefined });
    expect(useConnectivity.getState().online).toBe(true);
    await emit({ isConnected: true, isInternetReachable: false });
    expect(useConnectivity.getState().online).toBe(false);
  });

  it('stops listening when unmounted', async () => {
    const { unmount } = renderHook(() => useConnectivityWatch());
    await act(async () => {});
    unmount();
    expect(network.removed).toHaveBeenCalledTimes(1);
  });

  it('follows the browser online and offline events on the web, and not the network module', async () => {
    platform.OS = 'web';
    const { unmount } = renderHook(() => useConnectivityWatch());
    await act(async () => {});
    expect(network.listeners.size).toBe(0);
    expect(useConnectivity.getState().online).toBeNull();
    act(() => void window.dispatchEvent(new Event('offline')));
    expect(useConnectivity.getState().online).toBe(false);
    act(() => void window.dispatchEvent(new Event('online')));
    expect(useConnectivity.getState().online).toBe(true);
    unmount();
    act(() => void window.dispatchEvent(new Event('offline')));
    expect(useConnectivity.getState().online).toBe(true);
  });
});
