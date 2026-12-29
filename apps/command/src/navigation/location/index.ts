import { useSyncExternalStore } from 'react';

/**
 * The address of the console, over the browser's history: a screen is a path and its filters are the query, so back,
 * forward, refresh and a copied link lead to the same place. A new screen is a new entry (the browser's back returns
 * from it); a change inside a screen replaces the entry, so back never walks through typing or dragging.
 */
const listeners = new Set<() => void>();
/** The query each screen had last, so returning to it through the navigation shows it as it was left. */
const lastQuery = new Map<string, string>();
/** A step back the browser has not answered yet: a second close of the same screen must not step back twice. */
let leaving = false;
window.addEventListener('popstate', () => {
  leaving = false;
});

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener('popstate', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('popstate', listener);
  };
}

/** The address right now, for code that runs outside a render. */
export const currentUrl = () => new URL(window.location.href);

export const usePathname = () => useSyncExternalStore(subscribe, () => window.location.pathname);
export const useSearch = () => useSyncExternalStore(subscribe, () => window.location.search);

/** How many entries this tab added under the current one; zero on the entry the console was opened at. */
function depth(): number {
  const state: unknown = window.history.state;
  return typeof state === 'object' && state !== null && 'depth' in state && typeof state.depth === 'number'
    ? state.depth
    : 0;
}

/** Goes to `to` (a path with its query). The same path replaces the entry; `replace` forces it for another path. */
export function navigate(to: string, { replace = false }: { replace?: boolean } = {}): void {
  const from = currentUrl();
  const next = new URL(to, from);
  lastQuery.set(from.pathname, from.search);
  lastQuery.set(next.pathname, next.search);
  if (next.href === from.href) return;
  const stay = replace || next.pathname === from.pathname;
  window.history[stay ? 'replaceState' : 'pushState']({ depth: depth() + (stay ? 0 : 1) }, '', next);
  listeners.forEach((listener) => listener());
}

/** Goes to a screen with the query it had last. */
export function openScreen(pathname: string): void {
  navigate(`${pathname}${lastQuery.get(pathname) ?? ''}`);
}

/** Closes a screen that was opened over another: back to it, or to `fallback` when this tab started on the screen. */
export function goBack(fallback: string): void {
  if (depth() > 0) {
    if (!leaving) window.history.back();
    leaving = true;
  } else navigate(`${fallback}${lastQuery.get(fallback) ?? ''}`, { replace: true });
}

/** Forgets every screen's query and returns to the start, on sign-out and between tests. */
export function resetLocation(): void {
  lastQuery.clear();
  leaving = false;
  window.history.replaceState(null, '', '/');
  listeners.forEach((listener) => listener());
}
