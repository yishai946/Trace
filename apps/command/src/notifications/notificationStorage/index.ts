import { z } from 'zod';
import { AppNotification } from '../types';

/** What the notifications of one mission keep for the session: the list, which of it was read, and which no longer applies. */
const StoredNotes = z.object({
  items: z.array(AppNotification),
  read: z.array(z.string()),
  resolved: z.array(z.string()).default([]),
});
export type StoredNotes = z.infer<typeof StoredNotes>;

const keyOf = (missionId: string) => `trace.notifications.${missionId}`;

/** The list and the read marks kept for this mission; empty when there is none or the storage cannot be used. */
export function loadNotes(missionId: string): StoredNotes {
  try {
    const raw = window.sessionStorage.getItem(keyOf(missionId));
    if (raw) {
      const parsed = StoredNotes.safeParse(JSON.parse(raw));
      if (parsed.success) return parsed.data;
    }
  } catch {
    // A blocked or cleared storage, or text that is not JSON: start empty.
  }
  return { items: [], read: [], resolved: [] };
}

/** Keeps the list and the read marks for the session. A storage that cannot be written is not an error: it is only a convenience. */
export function saveNotes(missionId: string, notes: StoredNotes): void {
  try {
    window.sessionStorage.setItem(keyOf(missionId), JSON.stringify(notes));
  } catch {
    // Private window or full storage: the notifications stay in memory.
  }
}
