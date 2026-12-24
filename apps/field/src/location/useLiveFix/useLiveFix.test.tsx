import { act, renderHook, waitFor } from '@testing-library/react';
import { AppState, type AppStateStatus } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useLiveFix } from '.';

const screen = vi.hoisted(() => ({ focused: true }));
vi.mock('expo-router', () => ({ useIsFocused: () => screen.focused }));

type Listener = (location: {
  coords: { latitude: number; longitude: number; accuracy: number };
  timestamp: number;
}) => void;
const location = vi.hoisted(() => ({ permission: vi.fn(), watch: vi.fn() }));
vi.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  getForegroundPermissionsAsync: location.permission,
  watchPositionAsync: location.watch,
}));

const listeners: Listener[] = [];
const removals: ReturnType<typeof vi.fn>[] = [];
let appState: (status: AppStateStatus) => void = () => undefined;

const move = (longitude: number) =>
  act(() => listeners.at(-1)?.({ coords: { latitude: 31.7, longitude, accuracy: 5 }, timestamp: longitude }));
const watching = (count: number) => waitFor(() => expect(listeners).toHaveLength(count));

beforeEach(() => {
  screen.focused = true;
  listeners.length = 0;
  removals.length = 0;
  location.permission.mockReset().mockResolvedValue({ granted: true });
  location.watch.mockReset().mockImplementation(async (_options: unknown, listener: Listener) => {
    listeners.push(listener);
    const remove = vi.fn();
    removals.push(remove);
    return { remove };
  });
  vi.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    appState = handler;
    return { remove: vi.fn() };
  });
});
afterEach(() => vi.restoreAllMocks());

describe('useLiveFix', () => {
  it('follows the searcher as they move', async () => {
    const { result } = renderHook(() => useLiveFix());
    expect(result.current).toBeNull();
    await watching(1);
    move(35.1);
    expect(result.current).toEqual({ position: [35.1, 31.7], accuracy: 5, at: 35.1 });
    move(35.2);
    expect(result.current?.position).toEqual([35.2, 31.7]);
  });

  // A tab stays mounted: the position of an earlier visit must never be used as the current one (#761).
  it('forgets the position when the screen is left and takes a new one when it is back', async () => {
    const { result, rerender } = renderHook(() => useLiveFix());
    await watching(1);
    move(35.1);
    screen.focused = false;
    rerender();
    expect(result.current).toBeNull();
    expect(removals[0]).toHaveBeenCalled();
    screen.focused = true;
    rerender();
    expect(result.current).toBeNull();
    await watching(2);
    move(35.3);
    expect(result.current?.position).toEqual([35.3, 31.7]);
  });

  it('forgets the position in the background and watches again when the app returns', async () => {
    const { result } = renderHook(() => useLiveFix());
    await watching(1);
    move(35.1);
    act(() => appState('background'));
    expect(result.current).toBeNull();
    expect(removals[0]).toHaveBeenCalled();
    act(() => appState('active'));
    await watching(2);
    move(35.4);
    expect(result.current?.position).toEqual([35.4, 31.7]);
  });

  it('keeps the position through a short interruption such as a permission dialog', async () => {
    const { result } = renderHook(() => useLiveFix());
    await watching(1);
    move(35.1);
    act(() => appState('inactive'));
    act(() => appState('active'));
    expect(result.current?.position).toEqual([35.1, 31.7]);
    expect(location.watch).toHaveBeenCalledTimes(1);
  });

  it('never opens the location settings dialog', async () => {
    renderHook(() => useLiveFix());
    await watching(1);
    expect(location.watch.mock.calls[0]?.[0]).toMatchObject({ mayShowUserSettingsDialog: false });
  });

  it('ends a watch that started after the screen was left', async () => {
    const remove = vi.fn();
    let start: (subscription: { remove: () => void }) => void = () => undefined;
    location.watch.mockImplementation(() => new Promise((resolve) => (start = resolve)));
    const { unmount } = renderHook(() => useLiveFix());
    await waitFor(() => expect(location.watch).toHaveBeenCalled());
    unmount();
    await act(async () => start({ remove }));
    expect(remove).toHaveBeenCalled();
  });

  it('gives nothing when the watch cannot start', async () => {
    location.watch.mockRejectedValue(new Error('location is off'));
    const { result } = renderHook(() => useLiveFix());
    await waitFor(() => expect(location.watch).toHaveBeenCalled());
    expect(result.current).toBeNull();
  });

  it('gives nothing and watches nothing without the permission', async () => {
    location.permission.mockResolvedValue({ granted: false });
    const { result } = renderHook(() => useLiveFix());
    await waitFor(() => expect(location.permission).toHaveBeenCalled());
    expect(location.watch).not.toHaveBeenCalled();
    expect(result.current).toBeNull();
  });
});
