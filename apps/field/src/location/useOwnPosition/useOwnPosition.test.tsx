import { act, renderHook, waitFor } from '@testing-library/react';
import {
  getForegroundPermissionsAsync,
  hasServicesEnabledAsync,
  requestForegroundPermissionsAsync,
  watchPositionAsync,
} from 'expo-location';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LOCATION_CHECK_MS } from '../useWhenLocationReturns';
import { useOwnPosition } from '.';

vi.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: vi.fn(),
  requestForegroundPermissionsAsync: vi.fn(),
  watchPositionAsync: vi.fn(),
  hasServicesEnabledAsync: vi.fn(),
}));

const permission = (granted: boolean) => ({ granted }) as Awaited<ReturnType<typeof getForegroundPermissionsAsync>>;
const remove = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getForegroundPermissionsAsync).mockResolvedValue(permission(true));
  vi.mocked(hasServicesEnabledAsync).mockResolvedValue(true);
  vi.mocked(watchPositionAsync).mockImplementation(async (_options, onFix) => {
    onFix({ coords: { longitude: 35.1, latitude: 31.7 }, timestamp: 0 } as Parameters<typeof onFix>[0]);
    return { remove };
  });
});

describe('useOwnPosition', () => {
  it('follows the position while location is allowed, and stops on leaving', async () => {
    const { result, unmount } = renderHook(() => useOwnPosition(true));
    await waitFor(() => expect(result.current).toEqual([35.1, 31.7]));
    unmount();
    expect(remove).toHaveBeenCalledOnce();
  });

  it('never asks for permission, and has no position without it', async () => {
    vi.mocked(getForegroundPermissionsAsync).mockResolvedValue(permission(false));
    const { result } = renderHook(() => useOwnPosition(true));
    await waitFor(() => expect(getForegroundPermissionsAsync).toHaveBeenCalled());
    expect(result.current).toBeNull();
    expect(watchPositionAsync).not.toHaveBeenCalled();
    expect(requestForegroundPermissionsAsync).not.toHaveBeenCalled();
  });

  it('watches nothing while there is nothing to move off', async () => {
    const { result } = renderHook(() => useOwnPosition(false));
    expect(result.current).toBeNull();
    expect(getForegroundPermissionsAsync).not.toHaveBeenCalled();
  });

  it('has no position when the phone cannot give one', async () => {
    vi.mocked(watchPositionAsync).mockRejectedValue(new Error('location off'));
    const { result } = renderHook(() => useOwnPosition(true));
    await waitFor(() => expect(watchPositionAsync).toHaveBeenCalled());
    expect(result.current).toBeNull();
  });

  it('looks again when the search task changes, since starting a search may be what allows location', async () => {
    vi.mocked(getForegroundPermissionsAsync).mockResolvedValue(permission(false));
    const { result, rerender } = renderHook(({ task }) => useOwnPosition(true, task), {
      initialProps: { task: 'ready' },
    });
    await waitFor(() => expect(getForegroundPermissionsAsync).toHaveBeenCalled());
    expect(watchPositionAsync).not.toHaveBeenCalled();
    vi.mocked(getForegroundPermissionsAsync).mockResolvedValue(permission(true));
    rerender({ task: 'searching' });
    await waitFor(() => expect(result.current).toEqual([35.1, 31.7]));
  });

  // Opened with location off, the name never moved off the searcher's dot once it was on (#780).
  it('watches again when location comes back on', async () => {
    vi.useFakeTimers();
    vi.mocked(hasServicesEnabledAsync).mockResolvedValue(false);
    vi.mocked(watchPositionAsync).mockRejectedValueOnce(new Error('location off'));
    const { result } = renderHook(() => useOwnPosition(true));
    await act(() => vi.advanceTimersByTimeAsync(LOCATION_CHECK_MS));
    expect(result.current).toBeNull();
    vi.mocked(hasServicesEnabledAsync).mockResolvedValue(true);
    await act(() => vi.advanceTimersByTimeAsync(LOCATION_CHECK_MS));
    expect(result.current).toEqual([35.1, 31.7]);
    expect(watchPositionAsync).toHaveBeenCalledTimes(2);
    vi.useRealTimers();
  });

  it('never opens the location settings dialog', async () => {
    renderHook(() => useOwnPosition(true));
    await waitFor(() => expect(watchPositionAsync).toHaveBeenCalled());
    expect(vi.mocked(watchPositionAsync).mock.calls[0]?.[0]).toMatchObject({ mayShowUserSettingsDialog: false });
  });
});
