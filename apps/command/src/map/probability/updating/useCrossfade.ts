import { SOURCE, type MapProbability } from '@trace/map';
import type { Map as MapLibreMap, MapSourceDataEvent } from 'maplibre-gl';
import { useEffect, useRef, type RefObject } from 'react';
import { prefersReducedMotion } from '../../../hooks/prefersReducedMotion';
import styles from './updating.module.css';

/** The fade starts by then even when the map never reports the new data as drawn. */
const LONGEST_WAIT_MS = 1500;

/** A copy of what the map shows now, laid over it under the markers. */
function snapshot(map: MapLibreMap): HTMLCanvasElement | null {
  const source = map.getCanvas();
  const copy = document.createElement('canvas');
  copy.width = source.width;
  copy.height = source.height;
  const context = copy.getContext('2d');
  if (!context) return null;
  // Drawn and copied in one go: the map's own canvas is cleared once the browser has shown it.
  map.redraw();
  context.drawImage(source, 0, 0);
  copy.className = styles.previous ?? '';
  copy.setAttribute('aria-hidden', 'true');
  source.after(copy);
  return copy;
}

/** Fades the old picture out once the new probability data is in. Moving the map drops it at once. */
function fadeAway(map: MapLibreMap, picture: HTMLCanvasElement) {
  const remove = () => {
    clearTimeout(timer);
    map.off('sourcedata', onData);
    map.off('move', remove);
    picture.remove();
  };
  const fade = () => {
    clearTimeout(timer);
    map.off('sourcedata', onData);
    picture.addEventListener('animationend', remove, { once: true });
    picture.dataset.leaving = 'true';
  };
  const onData = (event: MapSourceDataEvent) => {
    if (event.sourceId === SOURCE.probability && event.isSourceLoaded) fade();
  };
  const timer = setTimeout(fade, LONGEST_WAIT_MS);
  map.on('sourcedata', onData);
  map.on('move', remove);
  return remove;
}

/** A soft change from one probability map to the next, instead of a jump. */
export function useCrossfade(
  mapRef: RefObject<MapLibreMap | null>,
  ready: boolean,
  probability: MapProbability | null | undefined,
) {
  const previous = useRef(probability);
  const remove = useRef<(() => void) | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = probability;
    const map = mapRef.current;
    if (!map || !ready || !before || !probability || before === probability || prefersReducedMotion()) return;
    // A picture of a moving map would lag behind it.
    if (map.isMoving()) return;
    remove.current?.();
    const picture = snapshot(map);
    remove.current = picture && fadeAway(map, picture);
  }, [mapRef, ready, probability]);
  useEffect(() => () => remove.current?.(), []);
}
