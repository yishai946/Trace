import { useEffect, useRef } from 'react';

/**
 * Moves focus to the returned element when `value` changes after the first render: the control that was pressed
 * unmounts (a proposal opens, or is approved or cancelled), and the keyboard continues from the section's title.
 */
export function useFocusOnChange<T extends HTMLElement>(value: unknown) {
  const ref = useRef<T>(null);
  const first = useRef(value);
  useEffect(() => {
    if (first.current === value) return;
    first.current = value;
    ref.current?.focus();
  }, [value]);
  return ref;
}
