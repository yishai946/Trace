const key = (userId: string) => `trace.command.openMission.${userId}`;

/** The mission the commander had open, kept for the tab so that a refresh does not send them back to the list. */
export function readOpenMission(userId: string): string | null {
  try {
    return sessionStorage.getItem(key(userId));
  } catch {
    return null;
  }
}

export function writeOpenMission(userId: string, missionId: string | null): void {
  try {
    if (missionId) sessionStorage.setItem(key(userId), missionId);
    else sessionStorage.removeItem(key(userId));
  } catch {
    // Storage can be blocked: the commander then starts from the list after a refresh.
  }
}
