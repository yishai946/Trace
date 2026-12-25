import { useLayoutEffect, useRef, type RefObject } from 'react';

/**
 * Puts the open panel in the browser's top layer, so no map edge, dialog or sheet cuts or covers it while it stays
 * next to the tile in the Tab order. The stylesheet places it from the tile's box and its own height.
 */
export function usePanelPlace(isOpen: boolean, tileRef: RefObject<HTMLElement | null>) {
  const panelRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const tile = tileRef.current;
    if (!isOpen || !panel || !tile) return;
    // Set here, not in the markup: without top layer support the attribute would only hide the panel.
    if ('showPopover' in panel) {
      panel.popover = 'manual';
      panel.showPopover();
    }
    const place = () => {
      const box = tile.getBoundingClientRect();
      panel.style.setProperty('--tile-left', `${box.left}px`);
      panel.style.setProperty('--tile-right', `${box.right}px`);
      panel.style.setProperty('--tile-bottom', `${box.bottom}px`);
      panel.style.setProperty('--panel-h', `${panel.offsetHeight}px`);
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [isOpen, tileRef]);
  return panelRef;
}
