import type { Map as MapLibreMap } from 'maplibre-gl';

/** How close a press must be to a vertex or midpoint (in pixels) to count as grabbing it. */
export const HANDLE_RADIUS_PX = 14;

type Press = { point: { x: number; y: number } };
type LngLatTuple = readonly [number, number];

const PRESS_EVENTS = ['mousedown', 'touchstart'] as const;
const RELEASE_EVENTS = ['mouseup', 'touchend', 'touchcancel'] as const;

/** The corners of the outline and the middle of each edge: what the user can grab to reshape it. */
function handlesOf(ring: readonly LngLatTuple[]): LngLatTuple[] {
  const handles: LngLatTuple[] = [...ring];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length];
    if (b) handles.push([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]);
  });
  return handles;
}

/** Whether a press at `point` (map pixels) lands on a vertex or midpoint of one of `rings` (the outline and its holes). */
export function grabsHandle(
  map: MapLibreMap,
  rings: readonly (readonly LngLatTuple[])[],
  point: { x: number; y: number },
): boolean {
  return rings.flatMap(handlesOf).some((lngLat) => {
    const p = map.project([lngLat[0], lngLat[1]]);
    return Math.hypot(p.x - point.x, p.y - point.y) <= HANDLE_RADIUS_PX;
  });
}

/**
 * Keeps the map still while a vertex is dragged. Terra Draw switches map panning off only once the drag has started,
 * so a quick press-and-move can pan the map before that. Here panning goes off at the press itself when it lands on a
 * vertex or midpoint of the outlines `getRings` returns (null when no boundary is being edited), and back on at release.
 * Returns the function that removes the listeners.
 */
export function guardVertexDrag(
  map: MapLibreMap,
  getRings: () => readonly (readonly LngLatTuple[])[] | null,
): () => void {
  let panWasOn = false;
  const onPress = (e: Press) => {
    const rings = getRings();
    if (!rings || !map.dragPan.isEnabled()) return;
    if (!grabsHandle(map, rings, e.point)) return;
    panWasOn = true;
    map.dragPan.disable();
  };
  const onRelease = () => {
    if (!panWasOn) return;
    panWasOn = false;
    map.dragPan.enable();
  };
  for (const type of PRESS_EVENTS) map.on(type, onPress);
  for (const type of RELEASE_EVENTS) map.on(type, onRelease);
  return () => {
    for (const type of PRESS_EVENTS) map.off(type, onPress);
    for (const type of RELEASE_EVENTS) map.off(type, onRelease);
    onRelease();
  };
}
