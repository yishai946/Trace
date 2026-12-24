import { useEffect, useRef } from 'react';

/** A dialog or a menu open over the page: Escape and the press that dismisses it are its own. */
const OVERLAY = '[role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';
/** What does its own thing when clicked: the controls, the mission navigation and the bell (which closes the list itself). */
const OWN_ACTION = 'a, button, input, select, textarea, label, nav, [role="button"], [role="link"]';

/** Escape in a field belongs to the field, such as the place search of the app bar. */
const FIELD = 'input, textarea, select';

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
    // Read on the press: by the time of the click the overlay it dismissed is already gone, and a drag that began on the
    // list (selecting text) ends as a click beside it.
    let pressIsTaken = false;
    const onPointerDown = ({ target }: Event) => {
      pressIsTaken = overlayOpen() || (target instanceof Node && !!list.current?.contains(target));
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || overlayOpen()) return;
      if (event.target instanceof Element && event.target.matches(FIELD)) return;
      close.current();
    };
    const onClick = (event: MouseEvent) => {
      const { target } = event;
      const taken = pressIsTaken || overlayOpen();
      pressIsTaken = false;
      if (taken || !(target instanceof Element) || !target.isConnected) return;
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
