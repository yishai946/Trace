import { useCallback, useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../../hooks/prefersReducedMotion';

/** Closed: the magnifier. Open: the search box. Closing: the box plays its closing animation, then the magnifier is back. */
export type LauncherState = 'closed' | 'open' | 'closing';

/**
 * Ctrl+K (Cmd+K on a Mac), with no other modifier. A Latin layout is read by the letter; another layout (Hebrew types
 * ל on that key) by the physical key, as the browser's own shortcut is.
 */
export function isSearchShortcut(e: KeyboardEvent): boolean {
  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return false;
  return /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() === 'k' : e.code === 'KeyK';
}

/**
 * The open and closed state of the app bar's place search, its closing animation and its shortcut. The shortcut is
 * read before any control on the page (capture phase), so a control that keeps the key to itself cannot hand Ctrl+K
 * to the browser, which would move the focus to its address bar.
 */
export function useLauncher() {
  const [state, setState] = useState<LauncherState>('closed');
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isSearchShortcut(e)) return;
      e.preventDefault();
      setState('open');
      // Already open: back to the field. Opening focuses it as it appears.
      boxRef.current?.querySelector('input')?.focus();
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, []);

  useEffect(() => {
    if (state !== 'closed' || !restoreFocus.current) return;
    restoreFocus.current = false;
    buttonRef.current?.focus();
  }, [state]);

  /** Closes the box; with `returnFocus`, the focus goes back to the magnifier (it was in the field). */
  const close = useCallback((returnFocus: boolean) => {
    restoreFocus.current = returnFocus;
    setState(prefersReducedMotion() ? 'closed' : 'closing');
  }, []);

  // The box is gone once its closing animation ends (or is cut short).
  const boxShown = state !== 'closed';
  useEffect(() => {
    const box = boxRef.current;
    if (!boxShown || !box) return;
    const onEnd = () => setState((current) => (current === 'closing' ? 'closed' : current));
    box.addEventListener('animationend', onEnd);
    box.addEventListener('animationcancel', onEnd);
    return () => {
      box.removeEventListener('animationend', onEnd);
      box.removeEventListener('animationcancel', onEnd);
    };
  }, [boxShown]);

  return { state, open: () => setState('open'), close, boxRef, buttonRef };
}
