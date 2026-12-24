import { useEffect, useRef } from 'react';

/**
 * Moves focus into a panel that opens over what opened it (on the phone it covers the searchers sheet), and gives it
 * back when the panel closes, unless the commander has already moved elsewhere.
 */
export function usePanelFocus(openId: string | null) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const panel = ref.current;
    if (!openId || !panel) return;
    const opener = document.activeElement;
    panel.focus();
    return () => {
      const current = document.activeElement;
      const left = current !== document.body && !panel.contains(current);
      if (!left && opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [openId]);
  return ref;
}
