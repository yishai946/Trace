import type { Map as MapLibreMap } from 'maplibre-gl';
import { grabsHandle } from '../vertexDragGuard';

type LngLatTuple = readonly [number, number];

/**
 * Terra Draw uses the first pointer move after a press only to start a drag and moves the vertex from the second one.
 * A drag made of a single move (a fast flick, or a touch that lands and lifts far away) would therefore leave the vertex
 * where it was. Right before the release, if the drag has seen fewer than two moves and the pointer is not where it was pressed,
 * this sends the missing moves to the release position so the vertex ends where the pointer was lifted.
 * `getRings` are the outlines being edited (null when none). Returns the function that removes the listeners.
 */
export function finishFlickDrag(
  map: MapLibreMap,
  getRings: () => readonly (readonly LngLatTuple[])[] | null,
): () => void {
  const canvas = map.getCanvas();
  const drag = { grabbed: false, moves: 0, x: 0, y: 0 }; // x, y: where the press landed
  const onDown = (e: PointerEvent) => {
    const rings = getRings();
    const rect = canvas.getBoundingClientRect();
    drag.grabbed =
      e.isPrimary && !!rings && grabsHandle(map, rings, { x: e.clientX - rect.left, y: e.clientY - rect.top });
    drag.moves = 0;
    drag.x = e.clientX;
    drag.y = e.clientY;
  };
  const onMove = (e: PointerEvent) => {
    if (!drag.grabbed || !e.isPrimary) return;
    drag.moves += 1;
  };
  const onUp = (e: PointerEvent) => {
    const { grabbed, moves } = drag;
    drag.grabbed = false;
    if (!grabbed || !e.isPrimary || moves >= 2) return;
    if (e.clientX === drag.x && e.clientY === drag.y) return;
    for (let i = moves; i < 2; i += 1) {
      canvas.dispatchEvent(
        new PointerEvent('pointermove', {
          bubbles: true,
          cancelable: true,
          isPrimary: true,
          pointerId: e.pointerId,
          pointerType: e.pointerType,
          clientX: e.clientX,
          clientY: e.clientY,
          buttons: e.buttons || 1,
        }),
      );
    }
  };
  // Capture phase: these run before Terra Draw's own listeners on the same canvas.
  canvas.addEventListener('pointerdown', onDown, true);
  canvas.addEventListener('pointermove', onMove, true);
  canvas.addEventListener('pointerup', onUp, true);
  return () => {
    canvas.removeEventListener('pointerdown', onDown, true);
    canvas.removeEventListener('pointermove', onMove, true);
    canvas.removeEventListener('pointerup', onUp, true);
  };
}
