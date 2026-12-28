import type { Map as MapLibreMap } from 'maplibre-gl';
import { describe, expect, it, vi } from 'vitest';
import { guardVertexDrag, HANDLE_RADIUS_PX } from './index';

type Listener = (e: { point: { x: number; y: number } }) => void;

/** A map whose coordinates are pixels, with the listeners and the pan switch of the real one. */
function fakeMap() {
  const listeners: Record<string, Listener[]> = {};
  const dragPan = {
    enabled: true,
    enable: vi.fn(() => (dragPan.enabled = true)),
    disable: vi.fn(() => (dragPan.enabled = false)),
  };
  const map = {
    dragPan: { ...dragPan, isEnabled: () => dragPan.enabled },
    project: ([x, y]: [number, number]) => ({ x, y }),
    on: (type: string, fn: Listener) => void (listeners[type] ??= []).push(fn),
    off: (type: string, fn: Listener) => void (listeners[type] = (listeners[type] ?? []).filter((l) => l !== fn)),
  };
  map.dragPan.enable = dragPan.enable;
  map.dragPan.disable = dragPan.disable;
  const fire = (type: string, x = 0, y = 0) => listeners[type]?.forEach((l) => l({ point: { x, y } }));
  return { map: map as unknown as MapLibreMap, dragPan, fire };
}

const square: [number, number][] = [
  [100, 100],
  [300, 100],
  [300, 300],
  [100, 300],
];

describe('guardVertexDrag', () => {
  it('stops the map from panning when a press lands on a vertex', () => {
    const { map, dragPan, fire } = fakeMap();
    guardVertexDrag(map, () => [square]);
    fire('mousedown', 100 + HANDLE_RADIUS_PX - 1, 100);
    expect(dragPan.enabled).toBe(false);
  });

  it('stops the map from panning on a midpoint (a vertex added by dragging)', () => {
    const { map, dragPan, fire } = fakeMap();
    guardVertexDrag(map, () => [square]);
    fire('touchstart', 200, 100);
    expect(dragPan.enabled).toBe(false);
  });

  it('leaves panning alone when the press is away from every handle', () => {
    const { map, dragPan, fire } = fakeMap();
    guardVertexDrag(map, () => [square]);
    fire('mousedown', 200, 200);
    expect(dragPan.enabled).toBe(true);
  });

  it('leaves panning alone when no boundary is being edited', () => {
    const { map, dragPan, fire } = fakeMap();
    guardVertexDrag(map, () => null);
    fire('mousedown', 100, 100);
    expect(dragPan.enabled).toBe(true);
  });

  it('turns panning back on when the press ends', () => {
    const { map, dragPan, fire } = fakeMap();
    guardVertexDrag(map, () => [square]);
    fire('mousedown', 100, 100);
    fire('mouseup');
    expect(dragPan.enabled).toBe(true);
  });

  it('does not turn on a pan that was off before the press', () => {
    const { map, dragPan, fire } = fakeMap();
    dragPan.enabled = false;
    guardVertexDrag(map, () => [square]);
    fire('mousedown', 100, 100);
    fire('mouseup');
    expect(dragPan.enabled).toBe(false);
  });

  it('stops listening when disposed', () => {
    const { map, dragPan, fire } = fakeMap();
    guardVertexDrag(map, () => [square])();
    fire('mousedown', 100, 100);
    expect(dragPan.enabled).toBe(true);
  });
});
