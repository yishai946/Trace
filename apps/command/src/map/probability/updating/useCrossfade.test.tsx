import type { MapProbability } from '@trace/map';
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCrossfade } from './useCrossfade';

const probability = (): MapProbability => ({ cells: [], containment: [], patches: [] });

function fakeMap(moving: boolean) {
  const container = document.createElement('div');
  const canvas = container.appendChild(document.createElement('canvas'));
  const listeners = new Map<string, () => void>();
  return {
    container,
    listeners,
    map: {
      getCanvas: () => canvas,
      redraw: vi.fn(),
      isMoving: () => moving,
      on: (type: string, listener: () => void) => void listeners.set(type, listener),
      off: (type: string) => void listeners.delete(type),
    },
  };
}

function renderOn(map: object) {
  const ref = { current: map as never };
  const first = probability();
  const hook = renderHook((data: MapProbability) => useCrossfade(ref, true, data), { initialProps: first });
  hook.rerender(probability());
  return hook;
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({ drawImage: vi.fn() } as never);
});
afterEach(() => vi.restoreAllMocks());

describe('useCrossfade', () => {
  it('lays a picture of the old map over the new one, and drops it when the map moves', () => {
    const { map, container, listeners } = fakeMap(false);
    renderOn(map);
    expect(container.querySelectorAll('canvas')).toHaveLength(2);
    listeners.get('move')?.();
    expect(container.querySelectorAll('canvas')).toHaveLength(1);
  });

  it('takes no picture of a moving map, and leaves none behind when it closes', () => {
    const moving = fakeMap(true);
    renderOn(moving.map);
    expect(moving.container.querySelectorAll('canvas')).toHaveLength(1);
    const still = fakeMap(false);
    renderOn(still.map).unmount();
    expect(still.container.querySelectorAll('canvas')).toHaveLength(1);
  });
});
