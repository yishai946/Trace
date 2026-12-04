import { useEffect, useRef, useState } from 'react';

/**
 * Calls `onDone` after `ms`, unless the pointer or the keyboard focus is on the element: the time then starts again
 * when it leaves. `ms` null never closes. Spread the result on the element.
 */
export function useAutoDismiss(ms: number | null, onDone: () => void) {
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const held = hovered || focused;
  // The latest callback, so a new function on each render does not restart the time.
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  }, [onDone]);

  useEffect(() => {
    if (ms === null || held) return;
    const timer = setTimeout(() => done.current(), ms);
    return () => clearTimeout(timer);
  }, [ms, held]);

  return {
    onMouseEnter: () => setHovered(true),
    onMouseLeave: () => setHovered(false),
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
  };
}
