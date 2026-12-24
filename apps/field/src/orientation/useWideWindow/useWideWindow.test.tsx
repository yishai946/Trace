import { renderHook } from '@testing-library/react';
import * as reactNative from 'react-native';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useWideWindow } from '.';

const windowIs = (width: number, height: number) =>
  vi.spyOn(reactNative, 'useWindowDimensions').mockReturnValue({ width, height, scale: 1, fontScale: 1 });

describe('useWideWindow', () => {
  afterEach(() => vi.restoreAllMocks());

  it('is true for a tablet held in landscape', () => {
    windowIs(1280, 800);
    expect(renderHook(() => useWideWindow()).result.current).toBe(true);
  });

  it('is false for a tablet held upright', () => {
    windowIs(800, 1280);
    expect(renderHook(() => useWideWindow()).result.current).toBe(false);
  });

  it('is false for a phone, even sideways', () => {
    windowIs(914, 411);
    expect(renderHook(() => useWideWindow()).result.current).toBe(false);
  });
});
