const key = (missionId: string) => `trace.command.seen.${missionId}`;

/** The ids of the reports and sightings this browser showed the commander, kept per mission so a reload does not bring them back. */
export function readSeen(missionId: string): Set<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key(missionId)) ?? '[]');
    return new Set(Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    // No storage, or something unreadable in it: everything counts as new.
    return new Set();
  }
}

export function writeSeen(missionId: string, seen: ReadonlySet<string>): void {
  try {
    localStorage.setItem(key(missionId), JSON.stringify([...seen]));
  } catch {
    // Private window or blocked storage: it is kept for this visit only.
  }
}
