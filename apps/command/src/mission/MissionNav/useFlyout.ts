import { useEffect, useRef, useState } from 'react';
import { headingTo, type Point } from './safeTriangle';
import type { NavGroupEntry } from './entries';

type GroupId = NavGroupEntry['id'];

export interface Flyout {
  id: GroupId;
  /** Opened by a press: it stays until it is pressed again, dismissed, or another group takes its place. */
  pinned: boolean;
  /** Opened from the keyboard: focus moves into it. */
  focus: boolean;
}

/** The pointer may stop this long on its way to a submenu before what is under it counts. */
const REST_MS = 500;
/** A submenu that hover opened closes this long after the pointer left it and its row. */
const LEAVE_MS = 250;

interface Pointer {
  apex: Point | null;
  rest?: ReturnType<typeof setTimeout>;
  leave?: ReturnType<typeof setTimeout>;
}

function stopTimers(pointer: Pointer) {
  clearTimeout(pointer.rest);
  clearTimeout(pointer.leave);
  pointer.leave = undefined;
}

/** The submenu of a group, found by its `data-nav-panel`: two exist for a moment while one replaces the other. */
const panelOf = (id: GroupId) => document.querySelector(`[data-nav-panel="${id}"]`);

/** The group whose row an element is in, read from the row's `data-nav-group`. */
function groupAt(target: Element, groups: readonly GroupId[]): GroupId | undefined {
  const row = target.closest<HTMLElement>('[data-nav-group]');
  return groups.find((id) => id === row?.dataset.navGroup);
}

/**
 * Which group of the navigation is open beside it. Hover opens at once; while another group is open the pointer may
 * cross its row on the way to that submenu (the safe triangle) without closing or switching it.
 */
export function useFlyout(groups: readonly GroupId[], grouped: boolean) {
  const [open, setOpen] = useState<Flyout | null>(null);
  // A window that grew has no groups; what was open must not come back when it shrinks again.
  if (open && !grouped) setOpen(null);
  const pointer = useRef<Pointer>({ apex: null });

  useEffect(() => {
    if (!open) return;
    const state = pointer.current;
    const show = (next: Flyout | null) => {
      stopTimers(state);
      state.apex = null;
      setOpen(next);
    };
    const settle = (over: GroupId | undefined) => {
      if (over) show({ id: over, pinned: false, focus: false });
      else if (!open.pinned) state.leave ??= setTimeout(() => show(null), LEAVE_MS);
    };
    const onMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || !(event.target instanceof Element)) return;
      const point = { x: event.clientX, y: event.clientY };
      const over = groupAt(event.target, groups);
      const panel = panelOf(open.id);
      clearTimeout(state.rest);
      if (over === open.id || panel?.contains(event.target)) {
        stopTimers(state);
        state.apex = point;
      } else if (panel && state.apex && headingTo(point, state.apex, panel.getBoundingClientRect())) {
        clearTimeout(state.leave);
        state.leave = undefined;
        state.rest = setTimeout(() => settle(over), REST_MS);
      } else {
        settle(over);
      }
    };
    // The map keeps its presses to itself, so an outside press is caught on the way down.
    const onDown = (event: PointerEvent) => {
      const { target } = event;
      if (!(target instanceof Element) || panelOf(open.id)?.contains(target) || groupAt(target, groups)) return;
      show(null);
    };
    // What hover opened has no focus to catch the key, and must still be dismissible.
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') show(null);
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointermove', onMove);
    document.addEventListener('pointerdown', onDown, true);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerdown', onDown, true);
      stopTimers(state);
    };
  }, [open, groups]);

  return {
    open,
    close: () => setOpen(null),
    /** From the keyboard: opens, or moves into what is open. */
    enter: (id: GroupId) => setOpen({ id, pinned: true, focus: true }),
    /** The pointer came onto a row; with a group already open the move listener decides instead. */
    hover: (id: GroupId) => setOpen((current) => current ?? { id, pinned: false, focus: false }),
    /** A press opens and pins; a second press of a pinned group closes it. */
    press: (id: GroupId, fromKeyboard: boolean) =>
      setOpen((current) => (current?.id === id && current.pinned ? null : { id, pinned: true, focus: fromKeyboard })),
  };
}
