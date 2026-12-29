import { defaultRangeExtractor, useVirtualizer } from '@tanstack/react-virtual';
import { useLayoutEffect, useRef, useState } from 'react';

/** Rows drawn beyond each edge of the view, so a fast scroll does not show a blank strip. */
const OVERSCAN = 10;
/** The view's height until it is measured. */
const FIRST_VIEW_HEIGHT = 800;

/** What the hook returns, without the scroll element's ref: what a list component needs to draw itself. */
export type VirtualRows = Omit<ReturnType<typeof useVirtualRows>, 'attach'>;

export interface VirtualRowsOptions {
  /** One key per row of the whole list, in the order shown. */
  keys: string[];
  /** A typical row's height, until the row is drawn and measured. */
  estimate: number;
  /**
   * Rows arrive above the one being read (a newest-first list): keep it where it is. At the very top the new rows
   * show at once. Leave it off where rows also change their order, or the view would follow a row that moved.
   */
  keepPlace?: boolean;
  /** What the list shows (its filter): when it changes, the view goes back to the top. */
  resetKey?: string;
  /** A row that was asked for: the view goes to it, once per `request`. */
  scrollTo?: { key: string | undefined; request: object | null };
}

/**
 * A list (table rows or `<li>`s) that scrolls through the whole list and draws only the rows near the view. `attach` is the ref of the
 * scrolling element (with `data-virtual-scroll`), each row's `gap` and `after` stand in for the rows left out.
 */
export function useVirtualRows({ keys, estimate, keepPlace = false, resetKey, scrollTo }: VirtualRowsOptions) {
  const [view, attach] = useState<HTMLDivElement | null>(null);
  const [scrolled, setScrolled] = useState(false);
  // The row last focused stays drawn wherever it goes: its menu or confirm dialog lives inside it and would close
  // with it, when the list re-sorts live or is scrolled.
  const [held, setHeld] = useState<string | null>(null);
  const virtualizer = useVirtualizer<HTMLDivElement, Element>({
    count: keys.length,
    getScrollElement: () => view,
    getItemKey: (index) => keys[index] ?? index,
    estimateSize: () => estimate,
    overscan: OVERSCAN,
    initialRect: { width: 0, height: FIRST_VIEW_HEIGHT },
    // "end" is what holds the row being read when rows are added before it.
    anchorTo: keepPlace && scrolled ? 'end' : 'start',
    rangeExtractor: (range) => {
      const drawn = defaultRangeExtractor(range);
      const at = held === null ? -1 : keys.indexOf(held);
      return at < 0 || drawn.includes(at) ? drawn : [...drawn, at].sort((a, b) => a - b);
    },
    onChange: (instance) => setScrolled((instance.scrollOffset ?? 0) > 0),
  });
  useLayoutEffect(() => {
    virtualizer.scrollToOffset(0);
    // Only a new resetKey goes back up, not the view being attached.
  }, [resetKey, virtualizer]);
  // Once per request: it must not pull the view back when rows arrive above the one asked for.
  const reached = useRef<object | null>(null);
  const wantedKey = scrollTo?.key;
  const request = scrollTo?.request ?? null;
  useLayoutEffect(() => {
    // Before the scrolling element is attached a scroll goes nowhere.
    const at = !view || wantedKey === undefined ? -1 : keys.indexOf(wantedKey);
    if (at < 0 || reached.current === request) return;
    reached.current = request;
    virtualizer.scrollToIndex(at);
  }, [view, wantedKey, request, keys, virtualizer]);
  const items = virtualizer.getVirtualItems();
  return {
    attach,
    rows: items.map((item, at) => ({
      index: item.index,
      /** The height of the rows left out just above this one. */
      gap: item.start - (items[at - 1]?.end ?? 0),
      /** Spread on the row's `<tr>`: its height is measured, and in a table a screen reader hears its place in the whole list. */
      props: {
        ref: virtualizer.measureElement,
        'data-index': item.index,
        'aria-rowindex': item.index + 2,
        // Focus events bubble from the row's dialogs too, portals included.
        onFocus: () => setHeld(keys[item.index] ?? null),
      },
    })),
    after: virtualizer.getTotalSize() - (items.at(-1)?.end ?? 0),
    /** The header row and every row of the list, drawn or not. */
    rowCount: keys.length + 1,
  };
}
