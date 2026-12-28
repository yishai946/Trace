// Outside the components: the map is taken off the screen and put back (a phone's other tabs), and a message the
// commander closed must not return with it. Kept until the page is reloaded.
const dismissed = new Set<string>();

/** Remembers that a mission's message was closed. */
export function dismissNotice(key: string): void {
  dismissed.add(key);
}

/** Whether the commander already closed this mission's message. */
export function isNoticeDismissed(key: string): boolean {
  return dismissed.has(key);
}
