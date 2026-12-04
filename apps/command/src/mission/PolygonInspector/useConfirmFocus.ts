import { useEffect, useRef, useState } from 'react';

/**
 * An inline confirmation that replaces its trigger: focus goes into it (on the cancel button) when it opens, and back to
 * the trigger when it is cancelled, so a keyboard user does not lose their place.
 */
export function useConfirmFocus() {
  const [confirming, setConfirming] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const cancelled = useRef(false);

  useEffect(() => {
    if (confirming) cancelRef.current?.focus();
    else if (cancelled.current) {
      cancelled.current = false;
      triggerRef.current?.focus();
    }
  }, [confirming]);

  return {
    confirming,
    cancelRef,
    triggerRef,
    open: () => setConfirming(true),
    close: () => setConfirming(false),
    cancel: () => {
      cancelled.current = true;
      setConfirming(false);
    },
  };
}
