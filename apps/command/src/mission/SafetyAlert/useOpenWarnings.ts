import { useEffect, useSyncExternalStore } from 'react';
import type { SafetyWarning } from '../safetyWarnings';

// Kept outside the components, so a closed warning stays closed when the view changes.
// shortcut: forgotten on reload; store it if commanders find it coming back.
let closed: ReadonlySet<string> = new Set();
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** One event: a searcher that goes out again later, or a new GPS loss, is a new event and pops up again. */
const eventId = (w: SafetyWarning) => `${w.key}@${w.since ?? ''}`;

export function closeWarning(warning: SafetyWarning): void {
  closed = new Set([...closed, eventId(warning)]);
  listeners.forEach((listener) => listener());
}

/** The warnings the commander has not closed. */
export function useOpenWarnings(warnings: SafetyWarning[]): SafetyWarning[] {
  const hidden = useSyncExternalStore(subscribe, () => closed);
  return warnings.filter((w) => !hidden.has(eventId(w)));
}

/** The warnings the commander closed whose condition still holds. */
export function useClosedWarnings(warnings: SafetyWarning[]): SafetyWarning[] {
  const hidden = useSyncExternalStore(subscribe, () => closed);
  return warnings.filter((w) => hidden.has(eventId(w)));
}

/** Forgets the closed warnings whose condition is over, so the same condition coming back later is a new event. */
export function useForgetEndedWarnings(warnings: SafetyWarning[]): void {
  useEffect(() => {
    const live = new Set(warnings.map(eventId));
    const kept = [...closed].filter((id) => live.has(id));
    if (kept.length === closed.size) return;
    closed = new Set(kept);
    listeners.forEach((listener) => listener());
  }, [warnings]);
}
