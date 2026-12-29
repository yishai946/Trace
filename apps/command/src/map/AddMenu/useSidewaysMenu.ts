import { useRef, useState } from 'react';
import { useMediaQuery } from '../../hooks/useMediaQuery';

/** A window so short that even under the grouped navigation there is no room above the button: the menu opens beside it. */
export const SHORT_ADD_MENU_QUERY = '(height < 540px) and (width > 768px)';

const GAP = 8;
/** The height of the menu's four items, before it is open and can be measured. */
const MENU_HEIGHT = 140;

/**
 * How far beside the button the sideways menu starts. Where the menu would reach up to the navigation, it starts past
 * that column, which reaches further in than the button.
 */
function clearOfNav(button: Element | null): number {
  const nav = document.querySelector('[data-mission-nav]');
  if (!button || !nav) return GAP;
  const own = button.getBoundingClientRect();
  const column = nav.getBoundingClientRect();
  return own.bottom - MENU_HEIGHT < column.bottom ? Math.max(0, own.left - column.left) + GAP : GAP;
}

/** Where the menu of the "+" opens: above the button, or beside it in a very short window. */
export function useSidewaysMenu() {
  const sideways = useMediaQuery(SHORT_ADD_MENU_QUERY);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [offset, setOffset] = useState(GAP);
  return {
    triggerRef,
    // Measured as it opens: the navigation may have been collapsed or resized since the button was drawn.
    onOpenChange: (open: boolean) => open && setOffset(sideways ? clearOfNav(triggerRef.current) : GAP),
    placement: sideways ? ('left bottom' as const) : ('top start' as const),
    offset,
  };
}
