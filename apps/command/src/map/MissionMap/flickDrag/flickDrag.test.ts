// @vitest-environment jsdom
import type { Map as MapLibreMap } from 'maplibre-gl';
import { describe, expect, it } from 'vitest';
import { finishFlickDrag } from './index';

const square: [number, number][] = [
  [100, 100],
  [300, 100],
  [300, 300],
  [100, 300],
];

/** A canvas at the page origin whose map projects coordinates to the same pixels. */
function setup(ring: [number, number][] | null = square) {
  const canvas = document.createElement('canvas');
  document.body.append(canvas);
  const map = { getCanvas: () => canvas, project: ([x, y]: [number, number]) => ({ x, y }) } as unknown as MapLibreMap;
  const dispose = finishFlickDrag(map, () => (ring ? [ring] : null));
  // What Terra Draw sees: its own listeners run after ours.
  const seen: { type: string; x: number }[] = [];
  for (const type of ['pointerdown', 'pointermove', 'pointerup']) {
    canvas.addEventListener(type, (e) => seen.push({ type, x: (e as PointerEvent).clientX }));
  }
  const fire = (type: string, x: number, y: number) =>
    canvas.dispatchEvent(
      new PointerEvent(type, { clientX: x, clientY: y, isPrimary: true, pointerId: 1, bubbles: true }),
    );
  return { fire, seen, dispose };
}

const types = (seen: { type: string }[]) => seen.map((s) => s.type);

describe('finishFlickDrag', () => {
  it('sends the missing move after a drag of one move that ends where it landed', () => {
    const { fire, seen } = setup();
    fire('pointerdown', 100, 100);
    fire('pointermove', 220, 220);
    fire('pointerup', 220, 220);
    expect(types(seen)).toEqual(['pointerdown', 'pointermove', 'pointermove', 'pointerup']);
    expect(seen[2]?.x).toBe(220);
  });

  it('sends two moves when the pointer lifted somewhere new without any move', () => {
    const { fire, seen } = setup();
    fire('pointerdown', 100, 100);
    fire('pointerup', 220, 220);
    expect(types(seen)).toEqual(['pointerdown', 'pointermove', 'pointermove', 'pointerup']);
  });

  it('adds nothing for a drag with several moves', () => {
    const { fire, seen } = setup();
    fire('pointerdown', 100, 100);
    fire('pointermove', 120, 120);
    fire('pointermove', 150, 150);
    fire('pointerup', 200, 200);
    expect(types(seen)).toEqual(['pointerdown', 'pointermove', 'pointermove', 'pointerup']);
  });

  it('adds nothing for a click on a vertex', () => {
    const { fire, seen } = setup();
    fire('pointerdown', 100, 100);
    fire('pointerup', 100, 100);
    expect(types(seen)).toEqual(['pointerdown', 'pointerup']);
  });

  it('adds nothing when the press was away from every vertex', () => {
    const { fire, seen } = setup();
    fire('pointerdown', 200, 200);
    fire('pointermove', 250, 250);
    fire('pointerup', 260, 260);
    expect(types(seen)).toEqual(['pointerdown', 'pointermove', 'pointerup']);
  });

  it('adds nothing when no boundary is being edited', () => {
    const { fire, seen } = setup(null);
    fire('pointerdown', 100, 100);
    fire('pointerup', 220, 220);
    expect(types(seen)).toEqual(['pointerdown', 'pointerup']);
  });

  it('stops listening when disposed', () => {
    const { fire, seen, dispose } = setup();
    dispose();
    fire('pointerdown', 100, 100);
    fire('pointerup', 220, 220);
    expect(types(seen)).toEqual(['pointerdown', 'pointerup']);
  });
});
