import { act, renderHook } from '@testing-library/react';
import type { Bounds } from '@trace/geo';
import { describe, expect, it, vi } from 'vitest';
import { useCameraControls } from './useCameraControls';

vi.mock('expo-location', () => ({ getCurrentPositionAsync: vi.fn(), requestForegroundPermissionsAsync: vi.fn() }));

const fitBounds = vi.fn();
const attach = (result: { current: ReturnType<typeof useCameraControls> }) => {
  Object.assign(result.current.camera, { current: { fitBounds, easeTo: vi.fn() } });
};

describe('useCameraControls', () => {
  it('frames the new area again when the bounds change on the map screen', () => {
    fitBounds.mockClear();
    const { result, rerender } = renderHook(({ bounds }: { bounds: Bounds }) => useCameraControls(bounds, true), {
      initialProps: { bounds: [35, 31, 35.1, 31.1] as Bounds },
    });
    attach(result);
    expect(fitBounds).not.toHaveBeenCalled();
    act(() => rerender({ bounds: [35.2, 31.2, 35.3, 31.3] }));
    expect(fitBounds).toHaveBeenCalledTimes(1);
    expect(fitBounds.mock.calls[0]?.[0]).toEqual([35.2, 31.2, 35.3, 31.3]);
  });

  it('leaves the camera alone when the same bounds are rebuilt', () => {
    fitBounds.mockClear();
    const { result, rerender } = renderHook(({ bounds }: { bounds: Bounds }) => useCameraControls(bounds, true), {
      initialProps: { bounds: [35, 31, 35.1, 31.1] as Bounds },
    });
    attach(result);
    act(() => rerender({ bounds: [35, 31, 35.1, 31.1] }));
    expect(fitBounds).not.toHaveBeenCalled();
  });
});
