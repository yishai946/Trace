import { useCallback, useState, type CSSProperties } from 'react';

/**
 * How far down the map's controls start: the height the stacked alerts really take, plus the gap under them. An alert
 * grows with its text, such as an SOS with a long name, so the height is measured, not counted. `measure` goes on the
 * alerts' box; without one there is nothing to move for.
 */
export function useOverlayHeight() {
  const [height, setHeight] = useState(0);
  const measure = useCallback((alerts: HTMLElement | null) => {
    if (!alerts || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => setHeight(entry?.borderBoxSize[0]?.blockSize ?? 0));
    observer.observe(alerts);
    return () => {
      observer.disconnect();
      setHeight(0);
    };
  }, []);
  const style: CSSProperties | undefined = height
    ? { '--map-overlay-top': `calc(${height}px + var(--space-4))` }
    : undefined;
  return { measure, style };
}
