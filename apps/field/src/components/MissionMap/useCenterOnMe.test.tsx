import { act, renderHook, waitFor } from '@testing-library/react';
import {
  getCurrentPositionAsync,
  getForegroundPermissionsAsync,
  getLastKnownPositionAsync,
  requestForegroundPermissionsAsync,
} from 'expo-location';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useCenterOnMe } from './useCenterOnMe';

vi.mock('expo-location', () => ({
  Accuracy: { High: 4 },
  getCurrentPositionAsync: vi.fn(),
  getForegroundPermissionsAsync: vi.fn(),
  getLastKnownPositionAsync: vi.fn(),
  requestForegroundPermissionsAsync: vi.fn(),
}));

const granted = { granted: true } as Awaited<ReturnType<typeof getForegroundPermissionsAsync>>;
const denied = { granted: false } as Awaited<ReturnType<typeof getForegroundPermissionsAsync>>;
const at = (longitude: number, latitude: number) =>
  ({ coords: { longitude, latitude } }) as Awaited<ReturnType<typeof getCurrentPositionAsync>>;

const easeTo = vi.fn();
const show = () => renderHook(() => useCenterOnMe({ current: { easeTo } }, true));

describe('useCenterOnMe', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(getForegroundPermissionsAsync).mockResolvedValue(granted);
    vi.mocked(requestForegroundPermissionsAsync).mockResolvedValue(granted);
  });

  it('shows the searcher dot once location is allowed', async () => {
    const { result } = show();
    await waitFor(() => expect(result.current.showsUser).toBe(true));
  });

  it('moves the camera to the current position', async () => {
    vi.mocked(getCurrentPositionAsync).mockResolvedValue(at(35.1, 31.7));
    const { result } = show();
    await act(() => result.current.centerOnMe());
    expect(easeTo).toHaveBeenCalledWith(expect.objectContaining({ center: [35.1, 31.7] }));
    expect(result.current.locateError).toBeNull();
  });

  it('falls back to the last known position when the phone gives no fresh fix', async () => {
    vi.mocked(getCurrentPositionAsync).mockRejectedValue(new Error('no fix'));
    vi.mocked(getLastKnownPositionAsync).mockResolvedValue(at(35.2, 31.8));
    const { result } = show();
    await act(() => result.current.centerOnMe());
    expect(easeTo).toHaveBeenCalledWith(expect.objectContaining({ center: [35.2, 31.8] }));
    expect(result.current.locateError).toBeNull();
  });

  it('says it cannot locate only when there is no position at all', async () => {
    vi.mocked(getCurrentPositionAsync).mockRejectedValue(new Error('no fix'));
    vi.mocked(getLastKnownPositionAsync).mockResolvedValue(null);
    const { result } = show();
    await act(() => result.current.centerOnMe());
    expect(result.current.locateError).toBe('לא ניתן לאתר אותך כרגע');
    expect(easeTo).not.toHaveBeenCalled();
  });

  it('says there is no permission and draws no dot', async () => {
    vi.mocked(getForegroundPermissionsAsync).mockResolvedValue(denied);
    vi.mocked(requestForegroundPermissionsAsync).mockResolvedValue(denied);
    const { result } = show();
    await act(() => result.current.centerOnMe());
    expect(result.current.locateError).toBe('אין הרשאת מיקום');
    expect(result.current.showsUser).toBe(false);
  });
});
