import { act, renderHook } from '@testing-library/react';
import type { Bounds } from '@trace/geo';
import type { LayoutChangeEvent } from 'react-native';
import { describe, expect, it, vi } from 'vitest';
import { useCameraControls } from './useCameraControls';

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

  it('frames the area again when only the assigned polygon changes', () => {
    fitBounds.mockClear();
    const bounds: Bounds = [35, 31, 35.1, 31.1];
    const { result, rerender } = renderHook(({ key }: { key: string }) => useCameraControls(bounds, true, key), {
      initialProps: { key: 'a' },
    });
    attach(result);
    act(() => rerender({ key: 'b' }));
    expect(fitBounds).toHaveBeenCalledTimes(1);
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

  it('returns to the own polygon, not the whole area, when there is one', () => {
    const { result } = renderHook(() => useCameraControls([35, 31, 36, 32], true, 'a', [35.1, 31.1, 35.2, 31.2]));
    attach(result);
    act(() => result.current.showArea?.());
    expect(fitBounds).toHaveBeenCalledWith([35.1, 31.1, 35.2, 31.2], expect.anything());
  });

  const layout = (height: number) =>
    ({ nativeEvent: { layout: { x: 0, y: 0, width: 375, height } } }) as LayoutChangeEvent;

  it('frames the area again when the height of the map changes, but not on its first layout (#1210)', () => {
    fitBounds.mockClear();
    const { result } = renderHook(() => useCameraControls([35, 31, 35.1, 31.1], true));
    attach(result);
    act(() => result.current.onLayout(layout(600)));
    act(() => result.current.onLayout(layout(600)));
    expect(fitBounds).not.toHaveBeenCalled();
    act(() => result.current.onLayout(layout(300)));
    expect(fitBounds).toHaveBeenCalledTimes(1);
  });

  it('stays where the searcher moved the map to, until they return to the area', () => {
    fitBounds.mockClear();
    const { result } = renderHook(() => useCameraControls([35, 31, 35.1, 31.1], true));
    attach(result);
    act(() => result.current.onLayout(layout(600)));
    act(() => result.current.lookElsewhere());
    act(() => result.current.onLayout(layout(300)));
    expect(fitBounds).not.toHaveBeenCalled();
    act(() => result.current.showArea?.());
    act(() => result.current.onLayout(layout(400)));
    expect(fitBounds).toHaveBeenCalledTimes(2);
  });

  it('leaves a map without controls alone', () => {
    fitBounds.mockClear();
    const { result } = renderHook(() => useCameraControls([35, 31, 35.1, 31.1], false));
    attach(result);
    act(() => result.current.onLayout(layout(600)));
    act(() => result.current.onLayout(layout(300)));
    expect(fitBounds).not.toHaveBeenCalled();
  });
});
