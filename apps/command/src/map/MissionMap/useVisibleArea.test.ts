import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useVisibleArea, type ViewedMap } from './useVisibleArea';

/** A map stand-in with just what the hook reads, and a way to fire its events. */
function fakeMap(pitch = 0) {
  const handlers = new Map<string, () => void>();
  const map: ViewedMap = {
    getBounds: () => ({ getWest: () => 35, getSouth: () => 31, getEast: () => 36, getNorth: () => 32 }),
    getZoom: () => 17,
    getPitch: () => pitch,
    on: (event, handler) => handlers.set(event, handler),
    off: (event) => handlers.delete(event),
  };
  return { map, fire: (event: string) => handlers.get(event)?.(), handlers };
}

const refTo = (map: ViewedMap) => ({ current: map });

describe('useVisibleArea', () => {
  it('tells the visible box and zoom when ready, and again after a move or a resize', () => {
    const { map, fire } = fakeMap();
    const onChange = vi.fn();
    renderHook(() => useVisibleArea(refTo(map), true, onChange));
    expect(onChange).toHaveBeenLastCalledWith({
      box: { west: 35, south: 31, east: 36, north: 32 },
      zoom: 17,
      tilted: false,
    });
    fire('moveend');
    fire('resize');
    expect(onChange).toHaveBeenCalledTimes(3);
  });

  it('says when the view is tilted, tells nothing before the map is ready, and stops listening on unmount', () => {
    const { map, handlers } = fakeMap(45);
    const onChange = vi.fn();
    const { rerender, unmount } = renderHook(({ ready }) => useVisibleArea(refTo(map), ready, onChange), {
      initialProps: { ready: false },
    });
    expect(onChange).not.toHaveBeenCalled();
    rerender({ ready: true });
    expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ tilted: true }));
    unmount();
    expect(handlers.size).toBe(0);
  });
});
