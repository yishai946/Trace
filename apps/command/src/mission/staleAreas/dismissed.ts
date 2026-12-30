import { useSyncExternalStore } from 'react';

/** The less relevant areas the commander already said "not now" to, per mission, in this browser. */
const keyOf = (missionId: string) => `trace.staleAreas.${missionId}`;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

function storedOf(missionId: string): string {
  try {
    return localStorage.getItem(keyOf(missionId)) ?? '';
  } catch {
    return '';
  }
}

/** The notice comes back only for an area that was not among them. */
export function useDismissedStale(missionId: string): ReadonlySet<string> {
  return new Set(useSyncExternalStore(subscribe, () => storedOf(missionId)).split(','));
}

export function dismissStale(missionId: string, ids: readonly string[]): void {
  try {
    localStorage.setItem(keyOf(missionId), ids.join(','));
  } catch {
    // Without storage the notice stays.
  }
  for (const listener of listeners) listener();
}
