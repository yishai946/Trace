import { useCallback, useEffect, useRef, useState } from 'react';
import { prefersReducedMotion } from '../../../hooks/prefersReducedMotion';

/** A little longer than the closing animation (180 ms in the styles). */
const CLOSE_FALLBACK_MS = 300;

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

  // The box is gone once its closing animation ends. A cancelled animation is not that end: closing cuts the opening
  // animation short. Should the end never come (the animation did not run), the box goes after the animation's time.
  const closing = state === 'closing';
  useEffect(() => {
    const box = boxRef.current;
    if (!closing || !box) return;
    const finish = () => setState((current) => (current === 'closing' ? 'closed' : current));
    const onEnd = (e: AnimationEvent) => {
      if (e.target === box) finish();
    };
    const fallback = window.setTimeout(finish, CLOSE_FALLBACK_MS);
    box.addEventListener('animationend', onEnd);
    return () => {
      window.clearTimeout(fallback);
      box.removeEventListener('animationend', onEnd);
    };
  }, [closing]);

  return { state, open: () => setState('open'), close, boxRef, buttonRef };
}
