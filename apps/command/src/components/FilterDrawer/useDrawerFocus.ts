import { useEffect, useRef } from 'react';

/** Focus moves into the sidebar as it opens, and back to where it was (the funnel) as it closes. */
export function useDrawerFocus(open: boolean) {
  const ref = useRef<HTMLElement>(null);
  const before = useRef<Element | null>(null);
  useEffect(() => {
    if (open) {
      before.current = document.activeElement;
      ref.current?.focus();
    } else if (before.current instanceof HTMLElement) {
      before.current.focus();
      before.current = null;
    }
  }, [open]);
  return { ref, tabIndex: -1 };
}
