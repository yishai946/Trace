// Outside the components: the map is taken off the screen and put back (a phone's other tabs), and a message the
// commander closed must not return with it. Kept until the page is reloaded, or until its reason is gone.
const dismissed = new Map<string, Set<string>>();
const listeners = new Set<() => void>();
const NONE: ReadonlySet<string> = new Set();

const notify = () => listeners.forEach((listener) => listener());

export function subscribeDismissed(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** The messages closed on a mission's map. The same set until it changes. */
export function dismissedNotices(missionId: string): ReadonlySet<string> {
  return dismissed.get(missionId) ?? NONE;
}

/** Remembers that a mission's message was closed. */
export function dismissNotice(missionId: string, text: string): void {
  dismissed.set(missionId, new Set([...dismissedNotices(missionId), text]));
  notify();
}

/** Forgets the closed messages that no longer hold, so that one whose reason comes back shows again. */
export function keepDismissed(missionId: string, holding: string[]): void {
  const closed = dismissedNotices(missionId);
  const kept = [...closed].filter((text) => holding.includes(text));
  if (kept.length === closed.size) return;
  dismissed.set(missionId, new Set(kept));
  notify();
}
