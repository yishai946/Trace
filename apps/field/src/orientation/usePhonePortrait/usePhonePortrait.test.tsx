import { renderHook } from '@testing-library/react';
import { lockAsync } from 'expo-screen-orientation';
import { Dimensions, Platform } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { usePhonePortrait } from '.';

vi.mock('expo-screen-orientation', () => ({
  lockAsync: vi.fn(),
  OrientationLock: { PORTRAIT_UP: 3 },
}));

const screenIs = (width: number, height: number) =>
  vi.spyOn(Dimensions, 'get').mockReturnValue({ width, height, scale: 1, fontScale: 1 });

describe('usePhonePortrait', () => {
  const os = Platform.OS;
  beforeEach(() => {
    vi.resetAllMocks();
    Platform.OS = 'android';
    vi.mocked(lockAsync).mockResolvedValue();
  });
  afterEach(() => {
    Platform.OS = os;
  });

  it('keeps a phone upright', () => {
    screenIs(411, 914);
    renderHook(() => usePhonePortrait());
    expect(lockAsync).toHaveBeenCalledWith(3);
  });

  it('keeps a phone upright when it starts held sideways', () => {
    screenIs(914, 411);
    renderHook(() => usePhonePortrait());
    expect(lockAsync).toHaveBeenCalledWith(3);
  });

  it('lets a tablet turn, so it is not letterboxed in landscape', () => {
    screenIs(1280, 800);
    renderHook(() => usePhonePortrait());
    expect(lockAsync).not.toHaveBeenCalled();
  });

  it('locks nothing on the web', () => {
    Platform.OS = 'web';
    screenIs(411, 914);
    renderHook(() => usePhonePortrait());
    expect(lockAsync).not.toHaveBeenCalled();
  });

  it('carries on when the phone refuses the lock', () => {
    screenIs(411, 914);
    vi.mocked(lockAsync).mockRejectedValue(new Error('unsupported'));
    expect(() => renderHook(() => usePhonePortrait())).not.toThrow();
  });
});
