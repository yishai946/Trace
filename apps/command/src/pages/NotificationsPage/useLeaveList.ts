import { useEffect, useRef } from 'react';

/** A dialog or a menu open over the page: Escape and the press that dismisses it are its own. */
const OVERLAY = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';
/** What does its own thing when clicked: the controls, the mission navigation and the bell (which closes the list itself). */
const OWN_ACTION = 'a, button, input, select, textarea, label, nav, [role="button"], [role="link"]';

const overlayOpen = () => document.querySelector(OVERLAY) !== null;

/** Escape, or a click on the empty space around the list, closes it. The returned ref goes on the list. */
export function useLeaveList(onClose: () => void) {
  const list = useRef<HTMLElement>(null);
  // A ref, so the listeners stay across renders and do not lose the press they saw.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    // Read on the press: by the time of the click the overlay it dismissed is already gone.
    let pressedOverOverlay = false;
    const onPointerDown = () => {
      pressedOverOverlay = overlayOpen();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !overlayOpen()) close.current();
    };
    const onClick = (event: MouseEvent) => {
      const { target } = event;
      const dismissedOverlay = pressedOverOverlay || overlayOpen();
      pressedOverOverlay = false;
      if (dismissedOverlay || !(target instanceof Element) || !target.isConnected) return;
      if (!list.current?.contains(target) && !target.closest(OWN_ACTION)) close.current();
    };
    document.addEventListener('pointerdown', onPointerDown, true);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onClick);
    };
  }, []);
  return list;
}
