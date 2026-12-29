import { useEffect, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';

/** Pointer travel time from the tile to its panel: interaction timing, not a design value. */
const CLOSE_DELAY_MS = 250;

/**
 * Open while the pointer is over the tile or its panel, or the focus is in one of them, as Google Maps' layer tile.
 * `wrapper` goes on the element that holds both, `tileRef` on the tile.
 */
export function useHoverOpen() {
  const [isOpen, setOpen] = useState(false);
  const tileRef = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const cancel = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  const open = () => {
    cancel();
    setOpen(true);
  };
  const closeNow = () => {
    cancel();
    setOpen(false);
  };
  const close = () => {
    cancel();
    timer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  };
  useEffect(() => cancel, []);

  /** Whether the focus stays between the tile and its panel. */
  const within = (e: FocusEvent) => e.currentTarget.contains(e.relatedTarget);

  return {
    isOpen,
    tileRef,
    /** For a press in the panel that opens something elsewhere, which the panel must not cover. */
    close: closeNow,
    wrapper: {
      onMouseEnter: open,
      onMouseLeave: close,
      // Only a focus that arrives from outside opens: the one Escape puts back on the tile must not.
      onFocus: (e: FocusEvent) => {
        if (!within(e)) open();
      },
      // Not a focus that falls back to a container around the control: a press on the panel's own text does that.
      onBlur: (e: FocusEvent) => {
        const next = e.relatedTarget;
        if (next && !within(e) && !next.contains(e.currentTarget)) closeNow();
      },
      onKeyDown: (e: KeyboardEvent) => {
        if (e.key !== 'Escape' || !isOpen) return;
        e.stopPropagation();
        tileRef.current?.focus();
        closeNow();
      },
    },
  };
}
