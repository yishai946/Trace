const key = (name: string, missionId: string) => `trace.command.${name}.${missionId}`;

/**
 * Ids the commander dealt with, kept per mission in this browser, so a reload does not bring them back: the reports
 * and sightings they saw (`seen`), the SOS they acknowledged (`sosAck`).
 */
export function readIds(name: string, missionId: string): Set<string> {
  try {
    const stored: unknown = JSON.parse(localStorage.getItem(key(name, missionId)) ?? '[]');
    return new Set(Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : []);
  } catch {
    // No storage, or something unreadable in it: nothing was dealt with.
    return new Set();
  }
}

export function writeIds(name: string, missionId: string, ids: ReadonlySet<string>): void {
  try {
    localStorage.setItem(key(name, missionId), JSON.stringify([...ids]));
  } catch {
    // Private window or blocked storage: it is kept for this visit only.
  }
}
