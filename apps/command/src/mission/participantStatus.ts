import type { Participant } from '@trace/schemas';

/**
 * Whether the searcher is searching right now. Only then does the phone track the position, so only then are its
 * connectivity, GPS and battery worth showing or warning about (a searcher outside a search is not "offline").
 */
export function isSearching(p: Pick<Participant, 'status' | 'taskStatus'>): boolean {
  return p.status !== 'available' && p.status !== 'ended' && p.taskStatus === 'searching';
}

/** The searcher's state in words, as in wireframe Cd08. */
export function statusLabel(p: Pick<Participant, 'status' | 'taskStatus'>): string {
  if (p.status === 'available') return 'זמין';
  if (p.status === 'ended') return 'סיים';
  if (p.taskStatus === 'searching') return 'בחיפוש';
  if (p.taskStatus === 'paused') return 'מושהה';
  // Finished the search task, still assigned to the polygon until the commander decides (UC-F08, decision 100).
  if (p.taskStatus === 'finished') return 'סיים חיפוש';
  return 'משובץ';
}
