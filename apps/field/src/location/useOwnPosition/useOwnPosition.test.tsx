import { renderHook, waitFor } from '@testing-library/react';
import { getForegroundPermissionsAsync, requestForegroundPermissionsAsync, watchPositionAsync } from 'expo-location';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useOwnPosition } from '.';

vi.mock('expo-location', () => ({
  Accuracy: { Balanced: 3 },
  getForegroundPermissionsAsync: vi.fn(),
  requestForegroundPermissionsAsync: vi.fn(),
  watchPositionAsync: vi.fn(),
}));

const permission = (granted: boolean) => ({ granted }) as Awaited<ReturnType<typeof getForegroundPermissionsAsync>>;
const remove = vi.fn();

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(getForegroundPermissionsAsync).mockResolvedValue(permission(true));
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
    vi.mocked(getForegroundPermissionsAsync).mockResolvedValueOnce(permission(false));
    const { result, rerender } = renderHook(({ task }) => useOwnPosition(true, task), {
      initialProps: { task: 'ready' },
    });
    await waitFor(() => expect(getForegroundPermissionsAsync).toHaveBeenCalledOnce());
    rerender({ task: 'searching' });
    await waitFor(() => expect(result.current).toEqual([35.1, 31.7]));
  });
});
