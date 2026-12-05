import type { SeenKind } from '@trace/schemas';
import { MARK_SEEN_MAX_IDS } from '@trace/schemas';

const KEY = /^trace\.command\.(seen|sosAck)\.([0-9a-f-]{36})$/;
const KINDS: Record<string, SeenKind> = { seen: 'seen', sosAck: 'sos_ack' };

export interface LegacyIds {
  storageKey: string;
  missionId: string;
  kind: SeenKind;
  /** In batches the API takes. */
  batches: string[][];
}

/**
 * What this browser kept in localStorage before the server did (#444): per mission, ids of what the commander saw and
 * the SOS they acknowledged. Read once to be sent to the server, then removed.
 */
export function readLegacyIds(): LegacyIds[] {
  const found: LegacyIds[] = [];
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      const storageKey = localStorage.key(i) ?? '';
      const match = KEY.exec(storageKey);
      const kind = KINDS[match?.[1] ?? ''];
      const missionId = match?.[2];
      if (!kind || !missionId) continue;
      const stored: unknown = JSON.parse(localStorage.getItem(storageKey) ?? '[]');
      const ids = Array.isArray(stored) ? stored.filter((id): id is string => typeof id === 'string') : [];
      const batches: string[][] = [];
      for (let from = 0; from < ids.length; from += MARK_SEEN_MAX_IDS)
        batches.push(ids.slice(from, from + MARK_SEEN_MAX_IDS));
      found.push({ storageKey, missionId, kind, batches });
    }
  } catch {
    // No storage, or something unreadable in it: nothing to move.
  }
  return found;
}

export function removeLegacyIds(storageKey: string): void {
  try {
    localStorage.removeItem(storageKey);
  } catch {
    // Blocked storage: it stays and is tried again next visit.
  }
}
